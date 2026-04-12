import {useMemo, useState} from 'react';
import {ArrowRight, ExternalLink} from 'lucide-react';
import {Link} from 'react-router-dom';
import {GlassPanel} from '@/components/aurora/GlassPanel';
import {PageHeader} from '@/components/aurora/PageHeader';
import {ErrorState} from '@/components/feedback/ErrorState';
import {LoadingState} from '@/components/feedback/LoadingState';
import {useLifiStatus} from '@/features/lifi/api/hooks';
import type {StatusQuery} from '@/features/lifi/model/types';
import {formatCurrency, parseNumeric, shortenAddress} from '@/lib/utils';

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
        eyebrow="History"
        title="Execution History"
        description="Prototype timeline with live LI.FI status lookup for a transaction hash."
      />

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
              placeholder="stargateV2"
            />
          </label>
          <label className="text-sm font-bold text-slate-900">
            From Chain (optional)
            <input
              className="aurora-input mt-2"
              value={fromChain}
              onChange={(event) => setFromChain(event.target.value)}
              placeholder="42161"
            />
          </label>
          <label className="text-sm font-bold text-slate-900">
            To Chain (optional)
            <input
              className="aurora-input mt-2"
              value={toChain}
              onChange={(event) => setToChain(event.target.value)}
              placeholder="10"
            />
          </label>
        </div>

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
            <Link to={`/history/execution/${encodeURIComponent(query.txHash)}`} className="mt-3 inline-flex items-center gap-1 font-bold text-primary">
              View execution detail <ArrowRight size={14} />
            </Link>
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
        <div className="mt-4 grid gap-3 md:grid-cols-2">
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
