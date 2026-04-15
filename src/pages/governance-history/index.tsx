import {useEffect, useMemo, useState} from 'react';
import {ArrowRight, History, Landmark} from 'lucide-react';
import {Link} from 'react-router-dom';
import {GlassPanel} from '@/components/aurora/GlassPanel';
import {PageHeader} from '@/components/aurora/PageHeader';
import {EmptyState} from '@/components/feedback/EmptyState';
import {ErrorState} from '@/components/feedback/ErrorState';
import {LoadingState} from '@/components/feedback/LoadingState';
import {useCreateTreasuryAutomationProposal, useLifiStatus, useSafeProposalStatus} from '@/features/lifi/api/hooks';
import {markGovernanceBridgePassed, readGovernanceBridgeRecord, readLastAutomationResult, writeLastAutomationResult, type GovernanceBridgeRecord, type StoredAutomationResult} from '@/lib/governance/bridge';
import {getSnapshotProposalStatus, type SnapshotProposalStatusResponse} from '@/lib/snapshot/client';
import type {StatusQuery} from '@/features/lifi/model/types';
import {formatPercent, shortenAddress} from '@/lib/utils';

interface GovernanceProposal {
  id: string;
  title: string;
  status: 'Voting' | 'Succeeded';
  quorumCurrent: number;
  quorumRequired: number;
  forVotes: string;
  againstVotes: string;
}

interface OperationalLogItem {
  id: string;
  label: string;
  title: string;
  details: string;
  time: string;
}

const GOVERNANCE_PROPOSALS: GovernanceProposal[] = [
  {
    id: 'OVP-12',
    title: 'Optimize Arbitrum Yields: Migrate USDC to Radiant V2',
    status: 'Voting',
    quorumCurrent: 68,
    quorumRequired: 40,
    forVotes: '12.4M AUR',
    againstVotes: '1.2M AUR',
  },
  {
    id: 'OVP-13',
    title: 'Add Stargate V2 to Whitelisted Protocols',
    status: 'Voting',
    quorumCurrent: 22,
    quorumRequired: 40,
    forVotes: '3.9M AUR',
    againstVotes: '0.4M AUR',
  },
  {
    id: 'OVP-11',
    title: 'Increase UMA Challenge Period to 48 Hours',
    status: 'Succeeded',
    quorumCurrent: 100,
    quorumRequired: 100,
    forVotes: '15.2M AUR',
    againstVotes: '0.1M AUR',
  },
];

const OPERATIONAL_LOGS: OperationalLogItem[] = [
  {
    id: 'log-1',
    label: 'Strategy',
    title: 'Yield rebalanced',
    details: '450,000 USDC moved from Aave V3 to Stargate lane.',
    time: '2026-04-11 11:15 UTC',
  },
  {
    id: 'log-2',
    label: 'Governance',
    title: 'oSnap payload published',
    details: 'Proposal package posted to Snapshot and IPFS.',
    time: '2026-04-11 09:00 UTC',
  },
  {
    id: 'log-3',
    label: 'Security',
    title: 'UMA window passed',
    details: 'No dispute in challenge period for execution #871.',
    time: '2026-04-10 17:40 UTC',
  },
];

export function GovernanceHistoryPage() {
  const [txHash, setTxHash] = useState('');
  const [governanceRecord, setGovernanceRecord] = useState<GovernanceBridgeRecord | null>(null);
  const [lastAutomation, setLastAutomation] = useState<StoredAutomationResult | null>(null);
  const [snapshotStatus, setSnapshotStatus] = useState<SnapshotProposalStatusResponse['status'] | null>(null);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);
  const [statusError, setStatusError] = useState<string>();
  const automationMutation = useCreateTreasuryAutomationProposal();

  useEffect(() => {
    setGovernanceRecord(readGovernanceBridgeRecord());
    setLastAutomation(readLastAutomationResult());
  }, []);

  const scopedLastAutomation = useMemo(() => {
    if (!lastAutomation || !governanceRecord?.proposalId) {
      return null;
    }

    return lastAutomation.snapshotProposalId === governanceRecord.proposalId ? lastAutomation : null;
  }, [governanceRecord?.proposalId, lastAutomation]);

  const safeProposal = automationMutation.data?.data.proposal ?? scopedLastAutomation?.proposal;
  const hasSafeProposal = Boolean(safeProposal?.safeTxHash);
  const safeProposalStatusQuery = useSafeProposalStatus(safeProposal?.safeTxHash, hasSafeProposal);
  const liveSafeProposal = safeProposalStatusQuery.data?.data.proposal;
  const snapshotProposalUrl = useMemo(() => {
    if (!governanceRecord?.proposalId || !governanceRecord.proposalSpace) {
      return null;
    }

    return `https://testnet.snapshot.org/#/${governanceRecord.proposalSpace}/proposal/${governanceRecord.proposalId}`;
  }, [governanceRecord?.proposalId, governanceRecord?.proposalSpace]);
  const safeAppUrl = useMemo(() => {
    const safeAddress = liveSafeProposal?.safeAddress || safeProposal?.safeAddress;
    if (!safeAddress) {
      return null;
    }
    return `https://app.safe.global/transactions/queue?safe=base:${safeAddress}`;
  }, [liveSafeProposal?.safeAddress, safeProposal?.safeAddress]);

  const statusQueryInput = useMemo<StatusQuery>(
    () => ({
      txHash: txHash.trim(),
    }),
    [txHash],
  );

  const statusQuery = useLifiStatus(statusQueryInput, Boolean(statusQueryInput.txHash));
  const status = statusQuery.data?.data;

  const createSafeProposal = async (record: GovernanceBridgeRecord) => {
    const result = await automationMutation.mutateAsync({
      safePayload: record.safePayload,
      trigger: record.trigger,
    });

    const scopedResult = {
      ...result.data,
      snapshotProposalId: record.proposalId,
    };

    writeLastAutomationResult(scopedResult);
    setLastAutomation(scopedResult);
    return result;
  };

  const markPassedAndCreateSafeProposal = async () => {
    if (!governanceRecord) {
      return;
    }

    if (governanceRecord.status !== 'passed') {
      const passedRecord = markGovernanceBridgePassed();
      if (!passedRecord) {
        return;
      }

      setGovernanceRecord(passedRecord);
      await createSafeProposal(passedRecord);
      return;
    }

    await createSafeProposal(governanceRecord);
  };

  useEffect(() => {
    if (!governanceRecord?.proposalId || hasSafeProposal) {
      return;
    }

    let cancelled = false;

    const checkStatus = async () => {
      try {
        setIsCheckingStatus(true);
        setStatusError(undefined);
        const response = await getSnapshotProposalStatus(governanceRecord.proposalId ?? '');
        if (cancelled) {
          return;
        }

        setSnapshotStatus(response.status);
        if (response.status.passedByRule) {
          await markPassedAndCreateSafeProposal();
        }
      } catch (error) {
        if (!cancelled) {
          setStatusError(error instanceof Error ? error.message : 'Failed to read Snapshot votes');
        }
      } finally {
        if (!cancelled) {
          setIsCheckingStatus(false);
        }
      }
    };

    void checkStatus();
    const timer = window.setInterval(() => {
      void checkStatus();
    }, 15_000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [governanceRecord?.proposalId, governanceRecord?.status, hasSafeProposal]);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Governance"
        title="Governance & History"
        description="Move from submitted Snapshot proposal to governance-approved Safe execution."
        actions={
          <>
            <Link to="/history" className="aurora-button-secondary px-4 py-2 text-sm">
              Execution History
            </Link>
            <Link to="/security-network" className="aurora-button-primary px-4 py-2 text-sm">
              Security Audit
            </Link>
          </>
        }
      />

      {governanceRecord ? (
        <GlassPanel className="space-y-4 p-6 md:p-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="aurora-kicker">Governance Bridge</p>
              <h2 className="mt-2 text-xl font-extrabold text-slate-900">{governanceRecord.proposalTitle}</h2>
              <p className="mt-2 text-sm font-medium text-on-surface-variant">
                Snapshot proposal {shortenAddress(governanceRecord.proposalId)} in {governanceRecord.proposalSpace || 'configured space'}
              </p>
            </div>
            <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] ${governanceRecord.status === 'passed' ? 'bg-emerald-600 text-white' : 'bg-amber-100 text-amber-800'}`}>
              {governanceRecord.status === 'passed' ? 'Governance Passed' : 'Submitted'}
            </span>
          </div>

          <div className="grid gap-3 md:grid-cols-4">
            <div className="rounded-2xl bg-white/45 p-4">
              <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Current APY</p>
              <p className="mt-2 text-sm font-bold text-slate-900">{formatPercent(governanceRecord.trigger.currentApy)}</p>
            </div>
            <div className="rounded-2xl bg-white/45 p-4">
              <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Target APY</p>
              <p className="mt-2 text-sm font-bold text-emerald-700">{formatPercent(governanceRecord.trigger.targetApy)}</p>
            </div>
            <div className="rounded-2xl bg-white/45 p-4">
              <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Spread</p>
              <p className="mt-2 text-sm font-bold text-slate-900">{formatPercent(governanceRecord.trigger.spread)}</p>
            </div>
            <div className="rounded-2xl bg-white/45 p-4">
              <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Target Venue</p>
              <p className="mt-2 text-sm font-bold text-slate-900">{governanceRecord.trigger.targetLabel || '--'}</p>
            </div>
          </div>

          {snapshotStatus ? (
            <div className="grid gap-3 md:grid-cols-4">
              <div className="rounded-2xl bg-white/45 p-4">
                <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Snapshot State</p>
                <p className="mt-2 text-sm font-bold text-slate-900">{snapshotStatus.state}</p>
              </div>
              <div className="rounded-2xl bg-white/45 p-4">
                <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">For</p>
                <p className="mt-2 text-sm font-bold text-emerald-700">{snapshotStatus.votes.for} / {governanceRecord.approvalRule?.requiredForVotes ?? 2}</p>
              </div>
              <div className="rounded-2xl bg-white/45 p-4">
                <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Against</p>
                <p className="mt-2 text-sm font-bold text-slate-900">{snapshotStatus.votes.against}</p>
              </div>
              <div className="rounded-2xl bg-white/45 p-4">
                <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Auto Rule</p>
                <p className="mt-2 text-sm font-bold text-slate-900">{snapshotStatus.passedByRule ? 'Passed' : 'Waiting for 2 For votes'}</p>
              </div>
            </div>
          ) : null}

          {hasSafeProposal ? (
            safeProposalStatusQuery.isPending ? (
              <LoadingState title="Syncing live Safe queue status" lines={2} />
            ) : safeProposalStatusQuery.error ? (
              <ErrorState
                title="Live Safe sync failed"
                message={safeProposalStatusQuery.error instanceof Error ? safeProposalStatusQuery.error.message : 'Failed to read Safe queue status'}
              />
            ) : liveSafeProposal ? (
              <div className="grid gap-3 md:grid-cols-4">
                <div className="rounded-2xl bg-white/45 p-4">
                  <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Safe Queue</p>
                  <p className="mt-2 text-sm font-bold text-slate-900">{liveSafeProposal.executed ? 'Executed' : 'Queued'}</p>
                </div>
                <div className="rounded-2xl bg-white/45 p-4">
                  <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Nonce</p>
                  <p className="mt-2 text-sm font-bold text-slate-900">{liveSafeProposal.nonce ?? '--'}</p>
                </div>
                <div className="rounded-2xl bg-white/45 p-4">
                  <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Confirmations</p>
                  <p className="mt-2 text-sm font-bold text-slate-900">
                    {liveSafeProposal.confirmationsSubmitted ?? 0} / {liveSafeProposal.confirmationsRequired ?? '--'}
                  </p>
                </div>
                <div className="rounded-2xl bg-white/45 p-4">
                  <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Submitted</p>
                  <p className="mt-2 text-sm font-bold text-slate-900">
                    {liveSafeProposal.submissionDate ? new Date(liveSafeProposal.submissionDate).toLocaleString() : '--'}
                  </p>
                </div>
              </div>
            ) : null
          ) : null}

          <div className="flex flex-wrap gap-3">
            {snapshotProposalUrl ? (
              <a
                href={snapshotProposalUrl}
                target="_blank"
                rel="noreferrer"
                className="aurora-button-secondary px-4 py-2 text-sm"
              >
                Open in Snapshot
              </a>
            ) : null}
            {safeAppUrl ? (
              <a
                href={safeAppUrl}
                target="_blank"
                rel="noreferrer"
                className="aurora-button-secondary px-4 py-2 text-sm"
              >
                Open Safe Queue
              </a>
            ) : null}
            <button
              type="button"
              className="aurora-button-primary px-4 py-2 text-sm"
              onClick={() => void markPassedAndCreateSafeProposal()}
              disabled={automationMutation.isPending || hasSafeProposal}
            >
              {automationMutation.isPending ? 'Creating Safe proposal...' : hasSafeProposal ? 'Safe proposal created' : governanceRecord.status === 'passed' ? 'Retry Safe proposal' : 'Mark as Passed'}
            </button>
            <button
              type="button"
              className="aurora-button-secondary px-4 py-2 text-sm"
              onClick={() => governanceRecord?.proposalId ? void getSnapshotProposalStatus(governanceRecord.proposalId).then((response) => { setSnapshotStatus(response.status); setStatusError(undefined); }).catch((error) => setStatusError(error instanceof Error ? error.message : 'Failed to read Snapshot votes')) : undefined}
              disabled={!governanceRecord.proposalId || isCheckingStatus}
            >
              {isCheckingStatus ? 'Checking Snapshot...' : 'Refresh Snapshot Votes'}
            </button>
            <Link to="/history" className="aurora-button-secondary px-4 py-2 text-sm">
              Open Execution Result
            </Link>
          </div>

          {safeProposal?.safeTxHash ? (
            <div className="rounded-2xl border border-emerald-200/70 bg-emerald-50/90 p-4">
              <p className="text-xs font-black uppercase tracking-[0.16em] text-emerald-700">Pending Safe Proposal Synced</p>
              <p className="mt-2 text-sm font-bold text-slate-900">{safeProposal.safeTxHash}</p>
              <p className="mt-2 text-xs font-medium text-slate-600">
                {liveSafeProposal
                  ? `Safe queue shows nonce ${liveSafeProposal.nonce ?? '--'} with ${liveSafeProposal.confirmationsSubmitted ?? 0} confirmation(s).`
                  : 'A Safe proposal record exists locally. Live queue sync is still loading.'}
              </p>
              <div className="mt-3 flex flex-wrap gap-3">
                {safeAppUrl ? (
                  <a href={safeAppUrl} target="_blank" rel="noreferrer" className="aurora-button-primary px-4 py-2 text-sm">
                    Open Safe Queue
                  </a>
                ) : null}
                <Link to="/history" className="aurora-button-secondary px-4 py-2 text-sm">
                  Open Execution Result
                </Link>
              </div>
            </div>
          ) : null}

          {automationMutation.error ? (
            <p className="text-sm font-semibold text-error">
              {automationMutation.error instanceof Error ? automationMutation.error.message : 'Failed to create Safe proposal'}
            </p>
          ) : null}

          {statusError ? (
            <p className="text-sm font-semibold text-error">{statusError}</p>
          ) : null}
        </GlassPanel>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-6">
          <div className="flex items-center justify-between px-1">
            <h2 className="inline-flex items-center gap-2 text-xl font-extrabold text-slate-900">
              <Landmark size={18} className="text-primary" /> Active Proposals
            </h2>
            <span className="aurora-chip">3 Open</span>
          </div>

          {GOVERNANCE_PROPOSALS.map((proposal) => (
            <div key={proposal.id}>
              <GlassPanel className="space-y-5 p-6 md:p-8">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-on-surface-variant">
                      {proposal.id}
                    </p>
                    <h3 className="mt-2 text-xl font-extrabold text-slate-900">{proposal.title}</h3>
                  </div>
                  {proposal.status === 'Voting' ? (
                    <button type="button" className="aurora-button-primary px-5 py-2.5 text-sm">
                      Vote Now
                    </button>
                  ) : (
                    <span className="aurora-chip text-primary">Succeeded</span>
                  )}
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between text-sm font-semibold">
                    <span className="text-on-surface-variant">Quorum</span>
                    <span className="text-slate-900">
                      {proposal.quorumCurrent}% / {proposal.quorumRequired}%
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-surface-container-high">
                    <div className="h-full rounded-full bg-primary" style={{width: `${proposal.quorumCurrent}%`}} />
                  </div>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  <div className="rounded-2xl bg-white/35 p-4">
                    <p className="aurora-kicker">For</p>
                    <p className="mt-1 text-sm font-extrabold text-primary">{proposal.forVotes}</p>
                  </div>
                  <div className="rounded-2xl bg-white/35 p-4">
                    <p className="aurora-kicker">Against</p>
                    <p className="mt-1 text-sm font-extrabold text-secondary">{proposal.againstVotes}</p>
                  </div>
                </div>
              </GlassPanel>
            </div>
          ))}
        </div>

        <div className="space-y-6">
          <GlassPanel className="space-y-4 p-6 md:p-8">
            <h2 className="inline-flex items-center gap-2 text-xl font-extrabold text-slate-900">
              <History size={18} className="text-secondary" /> Operational Log
            </h2>
            <div className="space-y-3">
              {OPERATIONAL_LOGS.map((item) => (
                <div key={item.id} className="rounded-2xl bg-white/45 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="aurora-chip">{item.label}</span>
                    <span className="text-xs font-semibold text-on-surface-variant">{item.time}</span>
                  </div>
                  <p className="mt-2 text-sm font-extrabold text-slate-900">{item.title}</p>
                  <p className="mt-1 text-xs font-medium text-on-surface-variant">{item.details}</p>
                </div>
              ))}
            </div>
          </GlassPanel>

          <GlassPanel className="space-y-5 p-6 md:p-8">
            <div>
              <p className="aurora-kicker">LI.FI Auxiliary Context</p>
              <h2 className="mt-2 text-xl font-extrabold text-slate-900">Linked Execution Status</h2>
              <p className="mt-1 text-sm font-medium text-on-surface-variant">
                Optional status probe for transaction hashes referenced by governance actions.
              </p>
            </div>

            <label className="block text-sm font-bold text-slate-900">
              Transaction Hash
              <input
                className="aurora-input mt-2"
                value={txHash}
                onChange={(event) => setTxHash(event.target.value)}
                placeholder="0x..."
              />
            </label>

            {!statusQueryInput.txHash ? (
              <EmptyState
                title="No transaction selected"
                message="Enter a transaction hash to load LI.FI execution status."
              />
            ) : statusQuery.isPending ? (
              <LoadingState title="Checking linked status" lines={3} />
            ) : statusQuery.error ? (
              <ErrorState
                title="Failed to load linked status"
                message={statusQuery.error instanceof Error ? statusQuery.error.message : 'Unknown LI.FI status error'}
              />
            ) : status ? (
              <div className="rounded-2xl bg-white/45 p-4">
                <p className="aurora-kicker">Current Status</p>
                <p className="mt-2 text-xl font-extrabold text-slate-900">{status.status}</p>
                <p className="text-sm font-medium text-on-surface-variant">{status.substatus ?? 'No substatus'}</p>
                <div className="mt-4 flex flex-wrap items-center gap-3 text-xs font-semibold text-on-surface-variant">
                  <span>From: {shortenAddress(status.fromAddress)}</span>
                  <span>To: {shortenAddress(status.toAddress)}</span>
                  <span>Tool: {status.tool ?? '--'}</span>
                </div>
                <Link
                  to={`/history/execution/${encodeURIComponent(statusQueryInput.txHash)}`}
                  className="mt-4 inline-block text-sm font-bold text-primary"
                >
                  View execution detail <ArrowRight size={14} className="ml-1 inline-block" />
                </Link>
              </div>
            ) : null}
          </GlassPanel>
        </div>
      </div>
    </div>
  );
}
