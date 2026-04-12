import {useMemo, useState} from 'react';
import {ArrowRight} from 'lucide-react';
import {Link} from 'react-router-dom';
import {GlassPanel} from '@/components/aurora/GlassPanel';
import {PageHeader} from '@/components/aurora/PageHeader';
import {ErrorState} from '@/components/feedback/ErrorState';
import {LoadingState} from '@/components/feedback/LoadingState';
import {DEFAULT_CHAIN_IDS} from '@/features/lifi/model/constants';
import {useLifiChains, useLifiTokens} from '@/features/lifi/api/hooks';
import type {Token} from '@/features/lifi/model/types';
import {formatCompactNumber, formatCurrency, parseNumeric, shortenAddress} from '@/lib/utils';

type TokenCard = Token & {
  chainName: string;
};

function resolveVenue(symbol: string) {
  const normalized = symbol.toUpperCase();
  if (normalized === 'USDC' || normalized === 'USDT') {
    return 'Stargate';
  }
  if (normalized === 'ETH' || normalized === 'WETH') {
    return 'Aave V3';
  }
  if (normalized === 'WBTC' || normalized === 'BTC') {
    return 'Radiant';
  }
  return 'Auto Route';
}

export function AssetsPage() {
  const chainsQuery = useLifiChains();
  const [selectedChains, setSelectedChains] = useState<Array<number | string>>(DEFAULT_CHAIN_IDS);
  const tokensQuery = useLifiTokens(selectedChains, selectedChains.length > 0);

  const chains = chainsQuery.data?.data.chains ?? [];
  const tokenMap = tokensQuery.data?.data.tokens ?? {};

  const chainNameById = useMemo(() => new Map(chains.map((chain) => [chain.id, chain.name])), [chains]);

  const tokenCards = useMemo<TokenCard[]>(() => {
    return Object.values(tokenMap)
      .flat()
      .slice()
      .sort((left, right) => (parseNumeric(right.priceUSD) ?? 0) - (parseNumeric(left.priceUSD) ?? 0))
      .slice(0, 9)
      .map((token) => ({
        ...token,
        chainName: chainNameById.get(token.chainId) ?? String(token.chainId),
      }));
  }, [tokenMap, chainNameById]);

  const totalVisibleValue = useMemo(
    () => tokenCards.reduce((sum, token) => sum + (parseNumeric(token.priceUSD) ?? 0), 0),
    [tokenCards],
  );

  if (chainsQuery.isPending || tokensQuery.isPending) {
    return <LoadingState title="Loading asset framework" lines={6} />;
  }

  const error = chainsQuery.error ?? tokensQuery.error;
  if (error) {
    return (
      <ErrorState
        title="Unable to load assets"
        message={error instanceof Error ? error.message : 'Unexpected LI.FI response'}
      />
    );
  }

  const toggleChain = (chainId: number) => {
    setSelectedChains((prev) => {
      if (prev.includes(chainId)) {
        return prev.length > 1 ? prev.filter((id) => id !== chainId) : prev;
      }
      return [...prev, chainId];
    });
  };

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Assets"
        title="Asset Intelligence"
        description="Prototype-first asset overview with KPI cards, core positions and quick treasury actions."
        actions={
          <Link to="/strategy" className="aurora-button-primary px-4 py-2 text-sm">
            Build Strategy
          </Link>
        }
      />

      <div className="grid gap-6 md:grid-cols-3">
        <GlassPanel className="p-6 md:p-8">
          <p className="aurora-kicker">Total Assets</p>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">{formatCurrency(totalVisibleValue)}</p>
          <p className="mt-2 text-sm font-medium text-on-surface-variant">
            Visible token sample across {formatCompactNumber(selectedChains.length)} selected chains
          </p>
        </GlassPanel>
        <GlassPanel className="border-l-4 border-secondary p-6 md:p-8">
          <p className="aurora-kicker">Idle Funds</p>
          <p className="mt-2 text-3xl font-extrabold text-secondary">
            {formatCurrency(totalVisibleValue * 0.4)}
          </p>
          <p className="mt-2 text-sm font-medium text-secondary-dim">0% yield - reserve segment</p>
        </GlassPanel>
        <GlassPanel className="border-l-4 border-primary p-6 md:p-8">
          <p className="aurora-kicker">Yielding Funds</p>
          <p className="mt-2 text-3xl font-extrabold text-primary">
            {formatCurrency(totalVisibleValue * 0.6)}
          </p>
          <p className="mt-2 text-sm font-medium text-primary-dim">Active allocation lanes</p>
        </GlassPanel>
      </div>

      <GlassPanel className="space-y-4 p-6 md:p-8">
        <p className="aurora-kicker">Portfolio Scope</p>
        <div className="flex flex-wrap gap-2">
          {chains.slice(0, 12).map((chain) => {
            const active = selectedChains.includes(chain.id);
            return (
              <button
                key={chain.id}
                type="button"
                onClick={() => toggleChain(chain.id)}
                className={active ? 'aurora-button-primary px-3 py-1.5 text-xs' : 'aurora-button-secondary px-3 py-1.5 text-xs'}
              >
                {chain.name}
              </button>
            );
          })}
        </div>
        <p className="text-xs font-semibold text-on-surface-variant">
          {selectedChains.length} chain(s) selected
        </p>
      </GlassPanel>

      <section className="space-y-4">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-2xl font-extrabold tracking-tight text-slate-900">Core Positions</h3>
          <span className="text-sm font-bold text-on-surface-variant">Top {tokenCards.length} by visible price</span>
        </div>
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {tokenCards.map((token) => (
            <div key={`${token.chainId}-${token.address}`}>
              <GlassPanel className="relative overflow-hidden p-6">
                <div className="absolute -right-10 -top-10 h-28 w-28 rounded-full bg-primary/10" />
                <div className="relative space-y-3">
                  <div>
                    <p className="text-lg font-extrabold text-slate-900">{token.symbol}</p>
                    <p className="text-xs font-medium text-on-surface-variant">{token.name}</p>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-on-surface-variant">Venue</span>
                    <span className="font-semibold text-slate-900">{resolveVenue(token.symbol)}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-on-surface-variant">Chain</span>
                    <span className="font-semibold text-slate-900">{token.chainName}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-on-surface-variant">Price</span>
                    <span className="font-semibold text-slate-900">{formatCurrency(parseNumeric(token.priceUSD))}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-on-surface-variant">Address</span>
                    <span className="font-mono text-xs text-slate-900">{shortenAddress(token.address)}</span>
                  </div>
                </div>
              </GlassPanel>
            </div>
          ))}
        </div>
      </section>

      <GlassPanel className="p-6 md:p-8">
        <h3 className="text-xl font-extrabold text-slate-900">Quick Operations</h3>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <Link to="/strategy" className="rounded-2xl bg-white/50 px-4 py-3 text-sm font-bold text-primary">
            Optimize Allocation <ArrowRight size={14} className="ml-1 inline-block" />
          </Link>
          <Link to="/security-network" className="rounded-2xl bg-white/50 px-4 py-3 text-sm font-bold text-primary">
            Security Audit
          </Link>
          <Link to="/history" className="rounded-2xl bg-white/50 px-4 py-3 text-sm font-bold text-primary">
            Execution History
          </Link>
        </div>
      </GlassPanel>
    </div>
  );
}
