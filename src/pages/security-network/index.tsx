import {Link} from 'react-router-dom';
import {GlassPanel} from '@/components/aurora/GlassPanel';
import {PageHeader} from '@/components/aurora/PageHeader';
import {ErrorState} from '@/components/feedback/ErrorState';
import {LoadingState} from '@/components/feedback/LoadingState';
import {useLifiChains, useLifiTools} from '@/features/lifi/api/hooks';
import {formatCompactNumber} from '@/lib/utils';

function riskScore(index: number) {
  const levels = ['Low', 'Medium', 'High'] as const;
  return levels[index % levels.length];
}

function maxExposure(index: number) {
  const bands = ['15%', '10%', '7%', '5%'];
  return bands[index % bands.length];
}

export function SecurityNetworkPage() {
  const chainsQuery = useLifiChains();
  const toolsQuery = useLifiTools();

  if (chainsQuery.isPending || toolsQuery.isPending) {
    return <LoadingState title="Loading security network framework" lines={5} />;
  }

  const error = chainsQuery.error ?? toolsQuery.error;
  if (error) {
    return (
      <ErrorState
        title="Unable to load security metadata"
        message={error instanceof Error ? error.message : 'Unexpected LI.FI response'}
      />
    );
  }

  const chains = chainsQuery.data?.data.chains ?? [];
  const bridges = toolsQuery.data?.data.bridges ?? [];
  const exchanges = toolsQuery.data?.data.exchanges ?? [];
  const protocols = [...bridges, ...exchanges].slice(0, 12);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Security"
        title="Security Audit"
        description="Prototype-first security surface for protocol integrity, network status, and allowlist governance."
        actions={
          <>
            <Link to="/oracle/uma/guardian" className="aurora-button-secondary px-4 py-2 text-sm">
              UMA Oracle
            </Link>
            <Link to="/governance-history" className="aurora-button-primary px-4 py-2 text-sm">
              Governance
            </Link>
          </>
        }
      />

      <div className="grid gap-6 md:grid-cols-3">
        <GlassPanel className="p-6 md:p-8">
          <div className="flex items-center justify-between">
            <p className="aurora-kicker">Zodiac Module</p>
            <span className="aurora-chip text-primary">Active</span>
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">Safe Multisig</p>
          <p className="mt-2 text-sm font-medium text-on-surface-variant">Last audit: 24h ago</p>
          <div className="mt-4 h-2 rounded-full bg-surface-container-high">
            <div className="h-full w-[95%] rounded-full bg-primary" />
          </div>
        </GlassPanel>
        <GlassPanel className="p-6 md:p-8">
          <div className="flex items-center justify-between">
            <p className="aurora-kicker">UMA Oracle</p>
            <span className="inline-flex items-center gap-2 text-xs font-extrabold uppercase text-primary">
              <span className="h-2 w-2 rounded-full bg-primary" />
              Connected
            </span>
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">100% Liveness</p>
          <p className="mt-2 text-sm font-medium text-on-surface-variant">Latency benchmark: 1.2s</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white/35 p-3">
              <p className="text-xs font-bold text-on-surface-variant">Window</p>
              <p className="text-lg font-extrabold text-slate-900">24h</p>
            </div>
            <div className="rounded-2xl bg-white/35 p-3">
              <p className="text-xs font-bold text-on-surface-variant">Disputes</p>
              <p className="text-lg font-extrabold text-slate-900">0</p>
            </div>
          </div>
        </GlassPanel>
        <GlassPanel className="p-6 md:p-8">
          <p className="aurora-kicker">Asset Guardians</p>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">3 / 5 Signers</p>
          <p className="mt-2 text-sm font-medium text-on-surface-variant">Threshold required for critical tx</p>
          <div className="mt-5 rounded-2xl bg-white/35 p-3">
            <p className="text-xs font-bold uppercase tracking-wide text-on-surface-variant">Chain Coverage</p>
            <p className="mt-1 text-xl font-extrabold text-slate-900">{formatCompactNumber(chains.length)}</p>
          </div>
        </GlassPanel>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <GlassPanel className="overflow-hidden p-0">
          <div className="flex items-center justify-between border-b border-white/35 p-6">
            <div>
              <h2 className="text-2xl font-extrabold text-slate-900">Protocol Whitelist</h2>
              <p className="mt-1 text-sm font-medium text-on-surface-variant">
                Approved liquidity venues and exposure limits.
              </p>
            </div>
            <button type="button" className="aurora-button-primary px-4 py-2 text-sm">
              Add Protocol
            </button>
          </div>
          <div className="overflow-auto">
            <table className="min-w-full">
              <thead>
                <tr className="bg-white/20 text-left">
                  <th className="px-6 py-4 text-xs font-extrabold uppercase tracking-[0.14em] text-on-surface-variant">
                    Protocol
                  </th>
                  <th className="px-6 py-4 text-xs font-extrabold uppercase tracking-[0.14em] text-on-surface-variant">
                    Risk
                  </th>
                  <th className="px-6 py-4 text-xs font-extrabold uppercase tracking-[0.14em] text-on-surface-variant">
                    Max Exposure
                  </th>
                  <th className="px-6 py-4 text-xs font-extrabold uppercase tracking-[0.14em] text-on-surface-variant">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {protocols.map((tool, index) => (
                  <tr key={`${tool.key}-${index}`} className="border-t border-white/30">
                    <td className="px-6 py-4 text-sm font-bold text-slate-900">{tool.name || tool.key}</td>
                    <td className="px-6 py-4 text-sm font-semibold text-on-surface-variant">{riskScore(index)}</td>
                    <td className="px-6 py-4 text-sm font-semibold text-on-surface-variant">{maxExposure(index)}</td>
                    <td className="px-6 py-4 text-sm font-semibold text-primary">Enabled</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassPanel>

        <GlassPanel className="space-y-4 p-6">
          <h3 className="text-xl font-extrabold text-slate-900">Network Snapshot</h3>
          <p className="text-sm font-medium text-on-surface-variant">
            Live chain list from LI.FI metadata.
          </p>
          <div className="space-y-2">
            {chains.slice(0, 10).map((chain) => (
              <div key={chain.id} className="flex items-center justify-between rounded-2xl bg-white/45 px-4 py-3">
                <span className="text-sm font-bold text-slate-900">{chain.name}</span>
                <span className="aurora-chip">{chain.id}</span>
              </div>
            ))}
          </div>
          <div className="rounded-2xl bg-white/35 p-4">
            <p className="aurora-kicker">Runtime</p>
            <p className="mt-2 text-sm font-semibold text-on-surface-variant">
              Bridges: {formatCompactNumber(bridges.length)} | Exchanges: {formatCompactNumber(exchanges.length)}
            </p>
          </div>
        </GlassPanel>
      </div>

      <GlassPanel className="p-6">
        <p className="aurora-kicker">Audit Note</p>
        <p className="mt-2 text-sm font-medium text-on-surface-variant">
          This page is a prototype-assembly framework. Metrics and risk bands are display scaffolding for your next
          round of edits.
        </p>
      </GlassPanel>
    </div>
  );
}
