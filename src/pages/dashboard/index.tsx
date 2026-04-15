import {Link} from 'react-router-dom';
import {GlassPanel} from '@/components/aurora/GlassPanel';
import {PageHeader} from '@/components/aurora/PageHeader';
import {ErrorState} from '@/components/feedback/ErrorState';
import {LoadingState} from '@/components/feedback/LoadingState';
import {useTreasuryReport} from '@/features/lifi/api/hooks';
import {TREASURY_SAFE_ADDRESS} from '@/features/lifi/model/constants';
import {formatCompactNumber, formatCurrency, formatPercent, shortenAddress} from '@/lib/utils';

function formatTokenAmount(amount: number) {
  if (amount >= 1000) {
    return formatCompactNumber(amount);
  }

  if (amount >= 1) {
    return amount.toFixed(2);
  }

  if (amount === 0) {
    return '0.00';
  }

  return amount.toFixed(4);
}

export function DashboardPage() {
  const treasuryQuery = useTreasuryReport(TREASURY_SAFE_ADDRESS);

  if (treasuryQuery.isPending) {
    return <LoadingState title="Loading live treasury report" lines={6} />;
  }

  if (treasuryQuery.error || !treasuryQuery.data?.data.report) {
    return (
      <ErrorState
        title="Unable to load treasury report"
        message={treasuryQuery.error instanceof Error ? treasuryQuery.error.message : 'Treasury data is unavailable'}
      />
    );
  }

  const report = treasuryQuery.data.data.report;
  const livePositions = [...report.positions.yielding, ...report.positions.idle].slice(0, 6);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Treasury Dashboard"
        title="Live DAO Treasury Report"
        description="Real Safe balances, live yield deployments, and a governance-ready path into the next treasury action."
        actions={
          <>
            <Link to="/strategy" className="aurora-button-primary px-4 py-2 text-sm">
              Build Next Policy
            </Link>
            <Link to="/governance-history" className="aurora-button-secondary px-4 py-2 text-sm">
              View Governance Bridge
            </Link>
            <Link to="/history" className="aurora-button-secondary px-4 py-2 text-sm">
              View Execution Result
            </Link>
          </>
        }
      />

      <GlassPanel className="p-6 md:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="aurora-kicker">Treasury Safe</p>
            <h2 className="mt-2 text-2xl font-extrabold text-slate-900">{shortenAddress(report.address)}</h2>
            <p className="mt-2 text-sm font-medium text-on-surface-variant">
              Last refresh {new Date(report.updatedAt).toLocaleString()}
            </p>
          </div>
          <Link to="/assets" className="rounded-2xl bg-white/50 px-4 py-3 text-sm font-bold text-primary">
            Open Full Holdings
          </Link>
        </div>
      </GlassPanel>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        <GlassPanel className="p-6 md:p-8">
          <p className="aurora-kicker">Total Treasury Value</p>
          <h2 className="mt-3 text-3xl font-extrabold text-slate-900">{formatCurrency(report.totalValueUsd)}</h2>
          <p className="mt-3 text-sm font-medium text-on-surface-variant">Idle + yielding positions across tracked chains</p>
        </GlassPanel>

        <GlassPanel className="p-6 md:p-8">
          <p className="aurora-kicker">Idle Capital</p>
          <h2 className="mt-3 text-3xl font-extrabold text-secondary">{formatCurrency(report.idleValueUsd)}</h2>
          <p className="mt-3 text-sm font-medium text-on-surface-variant">
            {formatPercent(report.idleShare * 100)} of treasury remains liquid
          </p>
        </GlassPanel>

        <GlassPanel className="p-6 md:p-8">
          <p className="aurora-kicker">Yielding Capital</p>
          <h2 className="mt-3 text-3xl font-extrabold text-primary">{formatCurrency(report.yieldingValueUsd)}</h2>
          <p className="mt-3 text-sm font-medium text-on-surface-variant">
            {formatPercent(report.yieldingShare * 100)} currently deployed through Earn
          </p>
        </GlassPanel>

        <GlassPanel className="p-6 md:p-8">
          <p className="aurora-kicker">Projected Annual Yield</p>
          <h2 className="mt-3 text-3xl font-extrabold text-slate-900">{formatCurrency(report.projectedAnnualYieldUsd)}</h2>
          <p className="mt-3 text-sm font-medium text-on-surface-variant">
            Based on current deployed balances and live vault APY
          </p>
        </GlassPanel>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <GlassPanel className="p-6 md:p-8">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-2xl font-extrabold text-slate-900">Chain Distribution</h3>
              <p className="mt-2 text-sm font-medium text-on-surface-variant">
                Which networks currently hold treasury capital and how much is deployed.
              </p>
            </div>
            <span className="aurora-chip">{formatCompactNumber(report.chainDistribution.length)} chains</span>
          </div>

          <div className="mt-6 space-y-3">
            {report.chainDistribution.map((chain) => (
              <div key={chain.chainId} className="rounded-2xl bg-white/45 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-slate-900">{chain.chainName}</p>
                    <p className="mt-1 text-xs font-medium text-on-surface-variant">Chain ID {chain.chainId}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-black text-slate-900">{formatCurrency(chain.valueUsd)}</p>
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">TVL</p>
                  </div>
                </div>
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  <div className="rounded-2xl bg-white/65 p-3">
                    <p className="text-[11px] font-black uppercase tracking-[0.14em] text-slate-500">Idle</p>
                    <p className="mt-1 text-sm font-bold text-secondary">{formatCurrency(chain.idleValueUsd)}</p>
                  </div>
                  <div className="rounded-2xl bg-white/65 p-3">
                    <p className="text-[11px] font-black uppercase tracking-[0.14em] text-slate-500">Yielding</p>
                    <p className="mt-1 text-sm font-bold text-primary">{formatCurrency(chain.yieldingValueUsd)}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </GlassPanel>

        <GlassPanel className="p-6 md:p-8">
          <h3 className="text-2xl font-extrabold text-slate-900">Current Deployment</h3>
          <p className="mt-2 text-sm font-medium text-on-surface-variant">
            The strongest live yielding position becomes the baseline for strategy automation.
          </p>

          {report.currentYieldingPosition ? (
            <div className="mt-6 rounded-3xl border border-emerald-200/70 bg-gradient-to-br from-white/80 via-emerald-50/80 to-cyan-50/70 p-5">
              <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-700">Current Best Yielding Position</p>
              <h4 className="mt-2 text-xl font-extrabold text-slate-900">{report.currentYieldingPosition.venueLabel}</h4>
              <p className="mt-2 text-sm font-medium text-slate-600">
                {report.currentYieldingPosition.assetSymbol} on {report.currentYieldingPosition.chainName}
              </p>
              <div className="mt-5 grid gap-3 md:grid-cols-2">
                <div className="rounded-2xl bg-white/80 p-4">
                  <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Position Value</p>
                  <p className="mt-2 text-sm font-bold text-slate-900">{formatCurrency(report.currentYieldingPosition.valueUsd)}</p>
                </div>
                <div className="rounded-2xl bg-white/80 p-4">
                  <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Live APY</p>
                  <p className="mt-2 text-sm font-bold text-emerald-700">{formatPercent(report.currentYieldingPosition.apy)}</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-6 rounded-2xl bg-white/45 p-4">
              <p className="text-sm font-semibold text-on-surface-variant">
                No active Earn deployment was found for this treasury address yet.
              </p>
            </div>
          )}

          <div className="mt-6 rounded-2xl bg-white/35 p-4">
            <p className="aurora-kicker">Demo Flow</p>
            <p className="mt-2 text-sm font-medium text-on-surface-variant">
              1. Verify treasury report here. 2. Open Strategy to compare live vault APY. 3. Open Governance Bridge to vote in Snapshot and create the next Safe proposal.
            </p>
          </div>
        </GlassPanel>
      </div>

      <GlassPanel className="p-6 md:p-8">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-xl font-extrabold text-slate-900">Live Positions</h3>
            <p className="mt-2 text-sm font-medium text-on-surface-variant">
              Mixed view of idle reserves and currently yielding capital.
            </p>
          </div>
          <Link to="/assets" className="text-sm font-bold text-primary">
            See full detail
          </Link>
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {livePositions.map((position) => (
            <div key={`${position.kind}-${position.chainId}-${position.asset.address}`} className="rounded-2xl bg-white/45 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-slate-900">{position.asset.symbol}</p>
                  <p className="mt-1 text-xs font-medium text-on-surface-variant">{position.chainName}</p>
                </div>
                <span className={`rounded-full px-3 py-1 text-[11px] font-black uppercase tracking-[0.14em] ${position.kind === 'yielding' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'}`}>
                  {position.kind}
                </span>
              </div>
              <p className="mt-4 text-lg font-extrabold text-slate-900">
                {formatTokenAmount(position.amount)} {position.asset.symbol}
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-700">{formatCurrency(position.valueUsd)}</p>
              <p className="mt-1 text-xs font-semibold text-on-surface-variant">{position.venueLabel}</p>
            </div>
          ))}
        </div>
      </GlassPanel>
    </div>
  );
}
