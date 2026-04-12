import {Link} from 'react-router-dom';
import {GlassPanel} from '@/components/aurora/GlassPanel';
import {PageHeader} from '@/components/aurora/PageHeader';
import {ErrorState} from '@/components/feedback/ErrorState';
import {LoadingState} from '@/components/feedback/LoadingState';
import {DEFAULT_CHAIN_IDS} from '@/features/lifi/model/constants';
import {useLifiChains, useLifiTokens, useLifiTools} from '@/features/lifi/api/hooks';
import {formatCompactNumber, formatCurrency, parseNumeric} from '@/lib/utils';

type PositionCard = {
  symbol: string;
  name: string;
  chainName: string;
  priceUSD?: string;
  address: string;
};

export function DashboardPage() {
  const chainsQuery = useLifiChains();
  const toolsQuery = useLifiTools();
  const tokensQuery = useLifiTokens(DEFAULT_CHAIN_IDS);

  if (chainsQuery.isPending || toolsQuery.isPending || tokensQuery.isPending) {
    return <LoadingState title="Loading Aurora dashboard" lines={5} />;
  }

  const error = chainsQuery.error ?? toolsQuery.error ?? tokensQuery.error;
  if (error) {
    return (
      <ErrorState
        title="Unable to load dashboard data"
        message={error instanceof Error ? error.message : 'Unexpected LI.FI response'}
      />
    );
  }

  const chains = chainsQuery.data?.data.chains ?? [];
  const bridges = toolsQuery.data?.data.bridges ?? [];
  const exchanges = toolsQuery.data?.data.exchanges ?? [];
  const tokenMap = tokensQuery.data?.data.tokens ?? {};
  const tokenCount = Object.values(tokenMap).reduce((acc, list) => acc + list.length, 0);
  const chainNameById = new Map(chains.map((chain) => [chain.id, chain.name]));

  const topPositions: PositionCard[] = Object.values(tokenMap)
    .flat()
    .sort((left, right) => (parseNumeric(right.priceUSD) ?? 0) - (parseNumeric(left.priceUSD) ?? 0))
    .slice(0, 3)
    .map((token) => ({
      symbol: token.symbol,
      name: token.name,
      chainName: chainNameById.get(token.chainId) ?? String(token.chainId),
      priceUSD: token.priceUSD,
      address: token.address,
    }));

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Overview"
        title="Asset Intelligence"
        description="Assemble the treasury cockpit with live LI.FI metadata and prototype-first Aurora layout."
        actions={
          <>
            <Link to="/strategy" className="aurora-button-primary px-4 py-2 text-sm">
              Optimize All Assets
            </Link>
            <Link to="/history" className="aurora-button-secondary px-4 py-2 text-sm">
              View Execution History
            </Link>
          </>
        }
      />

      <div className="grid gap-6 md:grid-cols-3">
        <GlassPanel className="p-6 md:p-8">
          <p className="aurora-kicker">Supported Chains</p>
          <h2 className="mt-3 text-3xl font-extrabold text-slate-900">{formatCompactNumber(chains.length)}</h2>
          <p className="mt-3 text-sm font-medium text-on-surface-variant">Live from /chains</p>
        </GlassPanel>

        <GlassPanel className="p-6 md:p-8">
          <p className="aurora-kicker">Route Tools</p>
          <h2 className="mt-3 text-3xl font-extrabold text-slate-900">{formatCompactNumber(bridges.length + exchanges.length)}</h2>
          <p className="mt-3 text-sm font-medium text-on-surface-variant">Bridges + exchanges from /tools</p>
        </GlassPanel>

        <GlassPanel className="p-6 md:p-8">
          <p className="aurora-kicker">Token Coverage</p>
          <h2 className="mt-3 text-3xl font-extrabold text-slate-900">{formatCompactNumber(tokenCount)}</h2>
          <p className="mt-3 text-sm font-medium text-on-surface-variant">Across default treasury chains</p>
        </GlassPanel>
      </div>

      <section className="space-y-4">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-2xl font-extrabold tracking-tight text-slate-900">Core Positions</h3>
          <Link to="/assets" className="text-sm font-bold text-primary">
            View All
          </Link>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {topPositions.map((position) => (
            <div key={`${position.chainName}-${position.address}`}>
              <GlassPanel className="relative overflow-hidden p-6 md:p-8">
                <div className="absolute -right-10 -top-10 h-28 w-28 rounded-full bg-primary/10" />
                <div className="relative space-y-4">
                  <div>
                    <p className="text-lg font-extrabold text-slate-900">{position.symbol}</p>
                    <p className="text-xs font-medium text-on-surface-variant">{position.name}</p>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-on-surface-variant">Chain</span>
                    <span className="font-semibold text-slate-900">{position.chainName}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-on-surface-variant">Price</span>
                    <span className="font-semibold text-slate-900">{formatCurrency(parseNumeric(position.priceUSD))}</span>
                  </div>
                </div>
              </GlassPanel>
            </div>
          ))}
        </div>
      </section>

      <GlassPanel className="p-6 md:p-8">
        <h3 className="text-xl font-extrabold text-slate-900">Operations</h3>
        <p className="mt-2 text-sm font-medium text-on-surface-variant">
          Use the prototype flow: strategy build, then execution tracking, then API inspection.
        </p>
        <div className="mt-5 grid gap-3 md:grid-cols-3">
          <Link to="/strategy" className="rounded-2xl bg-white/50 px-4 py-3 text-sm font-bold text-primary">
            Strategy Builder
          </Link>
          <Link to="/history" className="rounded-2xl bg-white/50 px-4 py-3 text-sm font-bold text-primary">
            Execution Timeline
          </Link>
          <Link to="/explorer/api" className="rounded-2xl bg-white/50 px-4 py-3 text-sm font-bold text-primary">
            API Explorer
          </Link>
        </div>
      </GlassPanel>
    </div>
  );
}
