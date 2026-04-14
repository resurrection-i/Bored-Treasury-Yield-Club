import {useEffect, useMemo, useState} from 'react';
import {ArrowRight, ExternalLink} from 'lucide-react';
import {Link} from 'react-router-dom';
import {GlassPanel} from '@/components/aurora/GlassPanel';
import {PageHeader} from '@/components/aurora/PageHeader';
import {ErrorState} from '@/components/feedback/ErrorState';
import {LoadingState} from '@/components/feedback/LoadingState';
import {useLifiStatus} from '@/features/lifi/api/hooks';
import {readLastAutomationResult, type StoredAutomationResult} from '@/lib/governance/bridge';
import type {StatusQuery} from '@/features/lifi/model/types';
import {formatCurrency, formatPercent, parseNumeric, shortenAddress} from '@/lib/utils';

interface TimelineItem {
  id: string;
  title: string;
  details: string;
  time: string;
  tone: 'primary' | 'secondary' | 'tertiary';
}

const STATIC_LOGS: TimelineItem[] = [
  {
    id: 'evt-2',
    title: 'oSnap payload generated',
    details: 'Snapshot proposal payload signed by treasury guardians.',
    time: '2026-04-11 11:15 UTC',
    tone: 'secondary',
  },
  {
    id: 'evt-3',
    title: 'UMA challenge window passed',
    details: 'No disputes observed during the challenge period.',
    time: '2026-04-11 09:00 UTC',
    tone: 'tertiary',
  },
  {
    id: 'evt-4',
    title: 'Zodiac execution confirmed',
    details: 'Treasury operation finalized and indexed by LI.FI status endpoint.',
    time: '2026-04-10 17:40 UTC',
    tone: 'primary',
  },
];

function toneClass(tone: TimelineItem['tone']) {
  if (tone === 'secondary') {
    return 'bg-secondary';
  }
  if (tone === 'tertiary') {
    return 'bg-tertiary';
  }
  return 'bg-primary';
}

export function HistoryPage() {
  const [txHash, setTxHash] = useState('');
  const [fromChain, setFromChain] = useState('');
  const [toChain, setToChain] = useState('');
  const [bridge, setBridge] = useState('');
  const [lastAutomation, setLastAutomation] = useState<StoredAutomationResult | null>(null);

  useEffect(() => {
    setLastAutomation(readLastAutomationResult());
  }, []);

  const query = useMemo<StatusQuery>(
    () => ({
      txHash: txHash.trim(),
      bridge: bridge.trim() || undefined,
      fromChain: fromChain.trim() || undefined,
      toChain: toChain.trim() || undefined,
    }),
    [txHash, bridge, fromChain, toChain],
  );

  const statusQuery = useLifiStatus(query, Boolean(query.txHash));
  const status = statusQuery.data?.data;
  const safeAppUrl = lastAutomation?.proposal?.safeAddress
    ? `https://app.safe.global/home?safe=base:${lastAutomation.proposal.safeAddress}`
    : null;
  const txExplorerUrl = status?.sending?.txLink || (query.txHash ? `https://basescan.org/tx/${query.txHash}` : null);
  const lifiExplorerUrl = status?.lifiExplorerLink || null;

  const timeline: TimelineItem[] = status
    ? [
        {
          id: 'evt-status',
          title: `Transfer status: ${status.status}`,
          details: `${status.substatus ?? 'No substatus'} | Tool: ${status.tool ?? 'N/A'} | To: ${formatCurrency(parseNumeric(status.receiving?.amountUSD))}`,
          time: 'Live',
          tone: status.status === 'FAILED' ? 'secondary' : 'primary',
        },
        ...STATIC_LOGS,
      ]
    : STATIC_LOGS;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Execution Result"
        title="Execution & Governance Result"
        description="Review the latest pending Safe proposal, then inspect LI.FI execution status when a transaction hash is available."
      />

      {lastAutomation?.proposal?.safeTxHash ? (
        <GlassPanel className="space-y-4 p-6 md:p-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="aurora-kicker">Latest Automation Outcome</p>
              <h2 className="mt-2 text-xl font-extrabold text-slate-900">Pending Safe proposal created</h2>
              <p className="mt-2 text-sm font-medium text-on-surface-variant">
                Safe {shortenAddress(lastAutomation.proposal.safeAddress)} is now collecting signatures for the next treasury move.
              </p>
            </div>
            <span className="rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-white">
              Pending Signatures
            </span>
          </div>

          <div className="grid gap-3 md:grid-cols-4">
            <div className="rounded-2xl bg-white/45 p-4">
              <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Safe Tx Hash</p>
              <p className="mt-2 break-all text-sm font-bold text-slate-900">{lastAutomation.proposal.safeTxHash}</p>
            </div>
            <div className="rounded-2xl bg-white/45 p-4">
              <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Current APY</p>
              <p className="mt-2 text-sm font-bold text-slate-900">{formatPercent(lastAutomation.trigger?.currentApy)}</p>
            </div>
            <div className="rounded-2xl bg-white/45 p-4">
              <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Target APY</p>
              <p className="mt-2 text-sm font-bold text-emerald-700">{formatPercent(lastAutomation.trigger?.targetApy)}</p>
            </div>
            <div className="rounded-2xl bg-white/45 p-4">
              <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Spread</p>
              <p className="mt-2 text-sm font-bold text-slate-900">{formatPercent(lastAutomation.trigger?.spread)}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            {safeAppUrl ? (
              <a href={safeAppUrl} target="_blank" rel="noreferrer" className="aurora-button-primary px-4 py-2 text-sm">
                Open Safe
              </a>
            ) : null}
            <Link to="/governance-history" className="aurora-button-secondary px-4 py-2 text-sm">
              Open Governance Bridge
            </Link>
          </div>
        </GlassPanel>
      ) : null}

      <GlassPanel className="space-y-4 p-6 md:p-8">
        <div className="grid gap-4 md:grid-cols-2">
          <label className="text-sm font-bold text-slate-900">
            Transaction Hash / Step ID
            <input
              className="aurora-input mt-2"
              value={txHash}
              onChange={(event) => setTxHash(event.target.value)}
              placeholder="0x..."
            />
          </label>
          <label className="text-sm font-bold text-slate-900">
            Bridge (optional)
            <input
              className="aurora-input mt-2"
              value={bridge}
              onChange={(event) => setBridge(event.target.value)}
              placeholder="Leave empty for direct Safe / custom calls"
            />
          </label>
          <label className="text-sm font-bold text-slate-900">
            From Chain (optional)
            <input
              className="aurora-input mt-2"
              value={fromChain}
              onChange={(event) => setFromChain(event.target.value)}
              placeholder="8453"
            />
          </label>
          <label className="text-sm font-bold text-slate-900">
            To Chain (optional)
            <input
              className="aurora-input mt-2"
              value={toChain}
              onChange={(event) => setToChain(event.target.value)}
              placeholder="8453"
            />
          </label>
        </div>
        <p className="text-xs font-medium text-on-surface-variant">
          For the current demo execution, use the Base transaction hash and set both chains to <span className="font-bold text-slate-900">8453</span>.
        </p>

        {statusQuery.isPending ? <LoadingState title="Querying transfer status" lines={2} /> : null}
        {statusQuery.error ? (
          <ErrorState
            title="Status query failed"
            message={statusQuery.error instanceof Error ? statusQuery.error.message : 'Unknown status error'}
          />
        ) : null}

        {status ? (
          <div className="rounded-2xl bg-white/45 p-4 text-sm font-medium text-on-surface-variant">
            <p>
              From: <span className="font-bold text-slate-900">{shortenAddress(status.fromAddress)}</span> | To:{' '}
              <span className="font-bold text-slate-900">{shortenAddress(status.toAddress)}</span>
            </p>
            <div className="mt-3 flex flex-wrap gap-3">
              <Link to={`/history/execution/${encodeURIComponent(query.txHash)}`} className="inline-flex items-center gap-1 font-bold text-primary">
                View execution detail <ArrowRight size={14} />
              </Link>
              {txExplorerUrl ? (
                <a href={txExplorerUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-bold text-primary">
                  Open on BaseScan <ExternalLink size={14} />
                </a>
              ) : null}
              {lifiExplorerUrl ? (
                <a href={lifiExplorerUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-bold text-primary">
                  Open on LI.FI Scan <ExternalLink size={14} />
                </a>
              ) : null}
            </div>
          </div>
        ) : null}
      </GlassPanel>

      <GlassPanel className="p-6 md:p-8">
        <h2 className="text-xl font-extrabold text-slate-900">Timeline</h2>
        <div className="relative mt-6 space-y-6">
          <div className="absolute bottom-2 left-4 top-2 w-px bg-surface-container-high" />
          {timeline.map((item) => (
            <div key={item.id} className="relative pl-12">
              <span className={`absolute left-1.5 top-1.5 h-5 w-5 rounded-full border-4 border-white ${toneClass(item.tone)}`} />
              <div className="rounded-2xl bg-white/45 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="text-sm font-bold text-slate-900">{item.title}</p>
                  <span className="text-xs font-semibold text-on-surface-variant">{item.time}</span>
                </div>
                <p className="mt-2 text-sm font-medium text-on-surface-variant">{item.details}</p>
              </div>
            </div>
          ))}
        </div>
      </GlassPanel>

      <GlassPanel className="p-6 md:p-8">
        <h3 className="text-lg font-extrabold text-slate-900">Explorer Links</h3>
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {safeAppUrl ? (
            <a
              href={safeAppUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-2xl bg-white/50 px-4 py-3 text-sm font-bold text-primary"
            >
              Open Safe <ExternalLink size={14} />
            </a>
          ) : null}
          {txExplorerUrl ? (
            <a
              href={txExplorerUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-2xl bg-white/50 px-4 py-3 text-sm font-bold text-primary"
            >
              Open BaseScan <ExternalLink size={14} />
            </a>
          ) : null}
          {lifiExplorerUrl ? (
            <a
              href={lifiExplorerUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-2xl bg-white/50 px-4 py-3 text-sm font-bold text-primary"
            >
              Open LI.FI Scan <ExternalLink size={14} />
            </a>
          ) : null}
          <Link to="/explorer/api" className="rounded-2xl bg-white/50 px-4 py-3 text-sm font-bold text-primary">
            Open API Explorer
          </Link>
          <a
            href="https://li.fi"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-2xl bg-white/50 px-4 py-3 text-sm font-bold text-primary"
          >
            LI.FI Docs <ExternalLink size={14} />
          </a>
        </div>
      </GlassPanel>
    </div>
  );
}

export {ExecutionDetailPage} from './execution-detail';
