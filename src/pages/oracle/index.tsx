import {useMemo, useState} from 'react';
import {Activity, Radar, ShieldAlert} from 'lucide-react';
import {Link, useParams} from 'react-router-dom';
import {GlassPanel} from '@/components/aurora/GlassPanel';
import {PageHeader} from '@/components/aurora/PageHeader';
import {EmptyState} from '@/components/feedback/EmptyState';
import {ErrorState} from '@/components/feedback/ErrorState';
import {LoadingState} from '@/components/feedback/LoadingState';
import {useLifiStatus} from '@/features/lifi/api/hooks';
import type {StatusQuery} from '@/features/lifi/model/types';
import {shortenAddress} from '@/lib/utils';

interface OracleSignal {
  label: string;
  state: 'Nominal' | 'Watch' | 'Investigate';
  details: string;
}

interface OracleEvent {
  id: string;
  title: string;
  time: string;
}

function normalizeOracleId(input?: string) {
  if (!input) {
    return 'guardian';
  }

  return input.replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase() || 'guardian';
}

export function OracleDetailPage() {
  const {id} = useParams<{id: string}>();
  const oracleId = normalizeOracleId(id);

  const [txHash, setTxHash] = useState('');
  const [bridge, setBridge] = useState('');

  const statusQueryInput = useMemo<StatusQuery>(
    () => ({
      txHash: txHash.trim(),
      bridge: bridge.trim() || undefined,
    }),
    [txHash, bridge],
  );

  const statusQuery = useLifiStatus(statusQueryInput, Boolean(statusQueryInput.txHash));
  const status = statusQuery.data?.data;

  const signals: OracleSignal[] = [
    {
      label: 'Feed Freshness',
      state: 'Nominal',
      details: 'Reference feed updates are within expected windows.',
    },
    {
      label: 'Deviation Guard',
      state: 'Watch',
      details: 'Cross-chain spreads are elevated on volatile pairs.',
    },
    {
      label: 'Execution Safety',
      state: status?.status === 'FAILED' ? 'Investigate' : 'Nominal',
      details: 'Derived from linked LI.FI execution statuses.',
    },
  ];

  const events: OracleEvent[] = [
    {
      id: 'evt-1',
      title: 'Global price feed heartbeat received',
      time: '2 min ago',
    },
    {
      id: 'evt-2',
      title: 'Cross-chain spread threshold reviewed',
      time: '12 min ago',
    },
    {
      id: 'evt-3',
      title: 'Challenge window monitor checkpoint',
      time: '35 min ago',
    },
  ];

  const uptimeScore = status?.status === 'FAILED' ? 97.2 : 99.9;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Oracle"
        title={`UMA Oracle Connection Detail: ${oracleId}`}
        description="Prototype-first oracle detail framework with health board, signal monitor, and LI.FI-linked probe."
        actions={
          <Link to="/security-network" className="aurora-button-secondary px-4 py-2 text-sm">
            Network View
          </Link>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
        <div className="space-y-6">
          <GlassPanel className="relative overflow-hidden p-8 md:p-10">
            <div className="absolute inset-0 bg-gradient-to-br from-primary/8 to-transparent" />
            <div className="relative space-y-5">
              <p className="aurora-kicker">Health Overview</p>
              <div className="mx-auto flex h-56 w-56 items-center justify-center rounded-full border-[10px] border-primary/25 bg-white/45">
                <div className="text-center">
                  <p className="text-5xl font-black text-primary">{uptimeScore.toFixed(1)}%</p>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-on-surface-variant">
                    Uptime Score
                  </p>
                </div>
              </div>
              <div className="text-center">
                <p className="text-2xl font-extrabold text-slate-900">Operational</p>
                <p className="text-sm font-medium text-on-surface-variant">
                  Global oracle clusters responding within expected parameters.
                </p>
              </div>
            </div>
          </GlassPanel>

          <div className="grid gap-6 md:grid-cols-2">
            <GlassPanel className="space-y-4 p-6">
              <p className="aurora-kicker">Liveness</p>
              <p className="text-4xl font-black text-slate-900">100%</p>
              <p className="text-sm font-medium text-on-surface-variant">Heartbeat confirmed across watchers</p>
            </GlassPanel>
            <GlassPanel className="space-y-4 p-6">
              <p className="aurora-kicker">Latency</p>
              <p className="text-4xl font-black text-slate-900">1.2s</p>
              <p className="text-sm font-medium text-on-surface-variant">Outperforming baseline by ~400ms</p>
            </GlassPanel>
            <GlassPanel className="space-y-4 p-6">
              <p className="aurora-kicker">Optimistic Window</p>
              <p className="text-4xl font-black text-slate-900">24h</p>
              <p className="text-sm font-medium text-on-surface-variant">Dispute window for security guarantees</p>
            </GlassPanel>
            <GlassPanel className="space-y-4 p-6">
              <p className="aurora-kicker">Last Scan</p>
              <p className="text-4xl font-black text-slate-900">2m</p>
              <p className="text-sm font-medium text-on-surface-variant">Continuous monitor cycle active</p>
            </GlassPanel>
          </div>
        </div>

        <div className="space-y-6">
          <GlassPanel className="space-y-5 p-6 md:p-8">
            <div className="flex items-center gap-2">
              <Radar size={18} className="text-primary" />
              <h2 className="text-xl font-extrabold text-slate-900">Signal Monitor</h2>
            </div>
            <div className="space-y-3">
              {signals.map((signal) => (
                <div key={signal.label} className="rounded-2xl bg-white/45 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-bold text-slate-900">{signal.label}</p>
                    <span className="aurora-chip">{signal.state}</span>
                  </div>
                  <p className="mt-2 text-xs font-medium text-on-surface-variant">{signal.details}</p>
                </div>
              ))}
            </div>
          </GlassPanel>

          <GlassPanel className="space-y-4 p-6 md:p-8">
            <h3 className="inline-flex items-center gap-2 text-lg font-extrabold text-slate-900">
              <Activity size={16} className="text-secondary" /> Event Feed
            </h3>
            {events.map((event) => (
              <div key={event.id} className="rounded-2xl bg-white/45 p-4">
                <p className="text-sm font-bold text-slate-900">{event.title}</p>
                <p className="mt-1 text-xs font-medium text-on-surface-variant">{event.time}</p>
              </div>
            ))}
          </GlassPanel>

          <GlassPanel className="space-y-5 p-6 md:p-8">
            <div className="flex items-center gap-2">
              <ShieldAlert size={18} className="text-primary" />
              <h2 className="text-xl font-extrabold text-slate-900">Linked Execution Probe</h2>
            </div>
            <p className="text-sm font-medium text-on-surface-variant">
              Use LI.FI status to correlate oracle alerts with transfer execution outcomes.
            </p>

            <label className="block text-sm font-bold text-slate-900">
              Transaction Hash
              <input
                className="aurora-input mt-2"
                value={txHash}
                onChange={(event) => setTxHash(event.target.value)}
                placeholder="0x..."
              />
            </label>

            <label className="block text-sm font-bold text-slate-900">
              Bridge (optional)
              <input
                className="aurora-input mt-2"
                value={bridge}
                onChange={(event) => setBridge(event.target.value)}
                placeholder="stargateV2"
              />
            </label>

            {!statusQueryInput.txHash ? (
              <EmptyState
                title="No execution selected"
                message="Provide tx hash to attach LI.FI status as oracle context."
              />
            ) : statusQuery.isPending ? (
              <LoadingState title="Checking LI.FI status" lines={3} />
            ) : statusQuery.error ? (
              <ErrorState
                title="Status probe failed"
                message={statusQuery.error instanceof Error ? statusQuery.error.message : 'Unknown LI.FI status error'}
              />
            ) : status ? (
              <div className="rounded-2xl bg-white/45 p-4">
                <p className="aurora-kicker">Execution Status</p>
                <p className="mt-2 text-xl font-extrabold text-slate-900">{status.status}</p>
                <p className="text-sm font-medium text-on-surface-variant">{status.substatus ?? 'No substatus'}</p>
                <div className="mt-4 flex flex-wrap items-center gap-3 text-xs font-semibold text-on-surface-variant">
                  <span>From: {shortenAddress(status.fromAddress)}</span>
                  <span>To: {shortenAddress(status.toAddress)}</span>
                  <span>Tool: {status.tool ?? '--'}</span>
                </div>
                <Link
                  to={`/history/execution/${encodeURIComponent(statusQueryInput.txHash)}`}
                  className="mt-3 inline-block text-sm font-bold text-primary"
                >
                  Open execution detail
                </Link>
              </div>
            ) : null}
          </GlassPanel>
        </div>
      </div>
    </div>
  );
}
