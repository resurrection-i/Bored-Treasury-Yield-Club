import {useState} from 'react';
import {Link} from 'react-router-dom';
import {GlassPanel} from '@/components/aurora/GlassPanel';
import {PageHeader} from '@/components/aurora/PageHeader';
import {ErrorState} from '@/components/feedback/ErrorState';
import {LoadingState} from '@/components/feedback/LoadingState';
import {useTreasuryReport} from '@/features/lifi/api/hooks';
import {TREASURY_SAFE_ADDRESS} from '@/features/lifi/model/constants';
import type {TreasuryPosition} from '@/features/lifi/model/types';
import {formatCompactNumber, formatCurrency, formatPercent, shortenAddress} from '@/lib/utils';

export function AssetsPage() {
  const [selectedKind, setSelectedKind] = useState<'all' | 'idle' | 'yielding'>('all');
  const treasuryQuery = useTreasuryReport(TREASURY_SAFE_ADDRESS);

  if (treasuryQuery.isPending) {
    return <LoadingState title="Loading treasury holdings" lines={6} />;
  }

  if (treasuryQuery.error || !treasuryQuery.data?.data.report) {
    return (
      <ErrorState
        title="Unable to load holdings"
        message={treasuryQuery.error instanceof Error ? treasuryQuery.error.message : 'Treasury data is unavailable'}
      />
    );
  }

  const report = treasuryQuery.data.data.report;
  const allPositions: TreasuryPosition[] = [...report.positions.yielding, ...report.positions.idle].sort(
    (left, right) => right.valueUsd - left.valueUsd,
  );

  const filteredPositions = allPositions.filter((position) => selectedKind === 'all' || position.kind === selectedKind);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Treasury Detail"
        title="Treasury Holdings & Yield Positions"
        description="Detailed reserve balances and active Earn deployments for the DAO Safe."
        actions={
          <>
            <Link to="/dashboard" className="aurora-button-secondary px-4 py-2 text-sm">
              Back to Dashboard
            </Link>
            <Link to="/strategy" className="aurora-button-primary px-4 py-2 text-sm">
              Compare New Policy
            </Link>
          </>
        }
      />

      <div className="grid gap-6 md:grid-cols-3">
        <GlassPanel className="p-6 md:p-8">
          <p className="aurora-kicker">Treasury Address</p>
          <p className="mt-2 text-xl font-extrabold text-slate-900">{shortenAddress(report.address)}</p>
          <p className="mt-2 text-sm font-medium text-on-surface-variant">Tracked across {formatCompactNumber(report.chainDistribution.length)} chains</p>
        </GlassPanel>
        <GlassPanel className="p-6 md:p-8">
          <p className="aurora-kicker">Liquid Reserve</p>
          <p className="mt-2 text-3xl font-extrabold text-secondary">{formatCurrency(report.idleValueUsd)}</p>
          <p className="mt-2 text-sm font-medium text-on-surface-variant">{formatPercent(report.idleShare * 100)} of the treasury stays immediately accessible</p>
        </GlassPanel>
        <GlassPanel className="p-6 md:p-8">
          <p className="aurora-kicker">Active Yield Book</p>
          <p className="mt-2 text-3xl font-extrabold text-primary">{formatCurrency(report.yieldingValueUsd)}</p>
          <p className="mt-2 text-sm font-medium text-on-surface-variant">{formatCompactNumber(report.positions.yielding.length)} yielding positions detected</p>
        </GlassPanel>
      </div>

      <GlassPanel className="space-y-4 p-6 md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-xl font-extrabold text-slate-900">Position Filters</h3>
            <p className="mt-2 text-sm font-medium text-on-surface-variant">Use this to isolate liquid reserves from deployed capital during the demo.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              {label: 'All', value: 'all' as const},
              {label: 'Idle', value: 'idle' as const},
              {label: 'Yielding', value: 'yielding' as const},
            ].map((filter) => (
              <button
                key={filter.value}
                type="button"
                onClick={() => setSelectedKind(filter.value)}
                className={selectedKind === filter.value ? 'aurora-button-primary px-3 py-1.5 text-xs' : 'aurora-button-secondary px-3 py-1.5 text-xs'}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>
      </GlassPanel>

      <section className="space-y-4">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-2xl font-extrabold tracking-tight text-slate-900">Live Positions</h3>
          <span className="text-sm font-bold text-on-surface-variant">{filteredPositions.length} visible</span>
        </div>

        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {filteredPositions.map((position) => (
            <div key={`${position.kind}-${position.chainId}-${position.asset.address}`}>
              <GlassPanel className="relative overflow-hidden p-6">
                <div className="absolute -right-10 -top-10 h-28 w-28 rounded-full bg-primary/10" />
                <div className="relative space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-lg font-extrabold text-slate-900">{position.asset.symbol}</p>
                      <p className="text-xs font-medium text-on-surface-variant">{position.asset.name}</p>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-[11px] font-black uppercase tracking-[0.14em] ${position.kind === 'yielding' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'}`}>
                      {position.kind}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-on-surface-variant">Chain</span>
                    <span className="font-semibold text-slate-900">{position.chainName}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-on-surface-variant">Balance</span>
                    <span className="font-semibold text-slate-900">{position.amount.toFixed(position.amount >= 1 ? 2 : 4)}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-on-surface-variant">Value</span>
                    <span className="font-semibold text-slate-900">{formatCurrency(position.valueUsd)}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-on-surface-variant">Venue</span>
                    <span className="text-right font-semibold text-slate-900">{position.venueLabel}</span>
                  </div>
                  {position.kind === 'yielding' ? (
                    <div className="grid gap-3 pt-2 md:grid-cols-2">
                      <div className="rounded-2xl bg-white/55 p-3">
                        <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">APY</p>
                        <p className="mt-1 text-sm font-bold text-emerald-700">{formatPercent(position.apy)}</p>
                      </div>
                      <div className="rounded-2xl bg-white/55 p-3">
                        <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Annualized</p>
                        <p className="mt-1 text-sm font-bold text-slate-900">{formatCurrency(position.projectedAnnualYieldUsd)}</p>
                      </div>
                    </div>
                  ) : null}
                </div>
              </GlassPanel>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
