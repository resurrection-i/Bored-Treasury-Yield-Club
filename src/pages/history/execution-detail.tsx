import {useMemo, useState} from 'react';
import {ArrowLeft} from 'lucide-react';
import {Link, useParams} from 'react-router-dom';
import {GlassPanel} from '@/components/aurora/GlassPanel';
import {PageHeader} from '@/components/aurora/PageHeader';
import {ErrorState} from '@/components/feedback/ErrorState';
import {LoadingState} from '@/components/feedback/LoadingState';
import {useLifiStatus} from '@/features/lifi/api/hooks';
import type {StatusQuery} from '@/features/lifi/model/types';
import {formatCurrency, parseNumeric, shortenAddress} from '@/lib/utils';

export function ExecutionDetailPage() {
  const {id} = useParams<{id: string}>();
  const txHash = decodeURIComponent(id ?? '').trim();
  const [bridge, setBridge] = useState('');
  const [fromChain, setFromChain] = useState('');
  const [toChain, setToChain] = useState('');

  const query = useMemo<StatusQuery>(
    () => ({
      txHash,
      bridge: bridge.trim() || undefined,
      fromChain: fromChain.trim() || undefined,
      toChain: toChain.trim() || undefined,
    }),
    [txHash, bridge, fromChain, toChain],
  );

  const statusQuery = useLifiStatus(query, Boolean(txHash));
  const status = statusQuery.data?.data;

  if (!txHash) {
    return <ErrorState title="Missing execution id" message="No transaction hash was provided in the route." />;
  }

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Execution Detail"
        title="Transfer Lifecycle"
        description="Detailed status inspection for a single LI.FI transfer execution."
        actions={
          <Link to="/history" className="aurora-button-secondary px-4 py-2 text-sm">
            <ArrowLeft size={16} className="mr-2 inline-block" />
            Back to History
          </Link>
        }
      />

      <GlassPanel className="space-y-4 p-6 md:p-8">
        <p className="text-sm font-bold text-slate-900">Transaction Hash</p>
        <code className="block rounded-2xl bg-white/45 px-4 py-3 text-xs text-on-surface-variant">{txHash}</code>
        <div className="grid gap-4 md:grid-cols-3">
          <label className="text-sm font-bold text-slate-900">
            Bridge
            <input
              className="aurora-input mt-2"
              value={bridge}
              onChange={(event) => setBridge(event.target.value)}
              placeholder="stargateV2"
            />
          </label>
          <label className="text-sm font-bold text-slate-900">
            From Chain
            <input
              className="aurora-input mt-2"
              value={fromChain}
              onChange={(event) => setFromChain(event.target.value)}
              placeholder="42161"
            />
          </label>
          <label className="text-sm font-bold text-slate-900">
            To Chain
            <input
              className="aurora-input mt-2"
              value={toChain}
              onChange={(event) => setToChain(event.target.value)}
              placeholder="10"
            />
          </label>
        </div>
      </GlassPanel>

      {statusQuery.isPending ? (
        <LoadingState title="Polling execution state" lines={4} />
      ) : statusQuery.error ? (
        <ErrorState
          title="Execution status failed"
          message={statusQuery.error instanceof Error ? statusQuery.error.message : 'Unknown status error'}
        />
      ) : status ? (
        <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
          <GlassPanel className="space-y-4 p-6 md:p-8">
            <h2 className="text-lg font-extrabold text-slate-900">Status Summary</h2>
            <div className="rounded-2xl bg-white/45 p-4">
              <p className="aurora-kicker">State</p>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">{status.status}</p>
              <p className="text-sm font-medium text-on-surface-variant">{status.substatus ?? 'No substatus'}</p>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-2xl bg-white/45 p-4">
                <p className="aurora-kicker">From Address</p>
                <p className="mt-2 text-sm font-bold text-slate-900">{shortenAddress(status.fromAddress)}</p>
              </div>
              <div className="rounded-2xl bg-white/45 p-4">
                <p className="aurora-kicker">To Address</p>
                <p className="mt-2 text-sm font-bold text-slate-900">{shortenAddress(status.toAddress)}</p>
              </div>
            </div>
            <div className="rounded-2xl bg-white/45 p-4">
              <p className="aurora-kicker">Receiving Amount (USD)</p>
              <p className="mt-2 text-sm font-bold text-slate-900">
                {formatCurrency(parseNumeric(status.receiving?.amountUSD))}
              </p>
            </div>
          </GlassPanel>

          <GlassPanel className="p-6 md:p-8">
            <h2 className="text-lg font-extrabold text-slate-900">Raw Status Payload</h2>
            <pre className="mt-4 max-h-[28rem] overflow-auto rounded-2xl bg-white/45 p-4 text-xs">
              {JSON.stringify(status, null, 2)}
            </pre>
          </GlassPanel>
        </div>
      ) : (
        <ErrorState title="No status response" message="LI.FI returned an empty status payload." />
      )}
    </div>
  );
}
