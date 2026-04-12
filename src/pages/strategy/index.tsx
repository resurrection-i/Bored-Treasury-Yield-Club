import {useEffect, useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
import {GlassPanel} from '@/components/aurora/GlassPanel';
import {PageHeader} from '@/components/aurora/PageHeader';
import {EmptyState} from '@/components/feedback/EmptyState';
import {ErrorState} from '@/components/feedback/ErrorState';
import {LoadingState} from '@/components/feedback/LoadingState';
import {DEFAULT_DEMO_ADDRESS} from '@/features/lifi/model/constants';
import {useLifiChains, useLifiConnections, useLifiTokens, useQuoteMutation, useRoutesMutation} from '@/features/lifi/api/hooks';
import type {ConnectionsQuery, QuoteQuery, QuoteResponse, RouteItem, RoutesRequest, Token} from '@/features/lifi/model/types';
import {createSnapshotProposal, previewSnapshotProposal, type SnapshotProposalPayload} from '@/lib/snapshot/client';
import {formatCurrency, parseNumeric, shortenAddress} from '@/lib/utils';
import {useWallet} from '@/lib/wallet/useWallet';

interface StrategyFormState {
  fromChainId: string;
  toChainId: string;
  fromTokenAddress: string;
  toTokenAddress: string;
  fromAmount: string;
}

interface ProposalBuildArgs {
  form: StrategyFormState;
  routes: RouteItem[];
  walletAddress: string;
  quoteData?: QuoteResponse;
  selectedFromToken?: Token;
  selectedToToken?: Token;
}

const INITIAL_FORM: StrategyFormState = {
  fromChainId: '',
  toChainId: '',
  fromTokenAddress: '',
  toTokenAddress: '',
  fromAmount: '1000000',
};

function findPreferredToken(tokens: Token[]) {
  if (tokens.length === 0) {
    return undefined;
  }

  return (
    tokens.find((token) => token.symbol.toUpperCase() === 'USDC') ??
    tokens.find((token) => token.symbol.toUpperCase() === 'USDT') ??
    tokens[0]
  );
}

function buildStrategyProposalInput({
  form,
  routes,
  walletAddress,
  quoteData,
  selectedFromToken,
  selectedToToken,
}: ProposalBuildArgs): Record<string, unknown> {
  const primaryRoute = routes[0];
  if (!primaryRoute) {
    throw new Error('Please generate routes first (Optimize All Assets).');
  }

  const now = Math.floor(Date.now() / 1000);
  const routeSteps = primaryRoute.steps?.length ?? 0;
  const fromSymbol = selectedFromToken?.symbol ?? 'FROM_TOKEN';
  const toSymbol = selectedToToken?.symbol ?? 'TO_TOKEN';

  return {
    title: `Treasury Rebalance ${fromSymbol} -> ${toSymbol}`,
    body: [
      'Auto-generated proposal from Fullstack-B strategy workflow.',
      '',
      `Route: chain ${form.fromChainId} -> ${form.toChainId}`,
      `Amount(raw): ${form.fromAmount}`,
      `Token path: ${fromSymbol} -> ${toSymbol}`,
      `Route steps: ${routeSteps}`,
      `Estimated toAmountUSD: ${primaryRoute.toAmountUSD ?? quoteData?.estimate?.toAmountUSD ?? 'N/A'}`,
      '',
      'If approved, this policy can be forwarded to oSnap / Safe execution.',
    ].join('\n'),
    discussion: '',
    choices: ['For', 'Against', 'Abstain'],
    start: now + 120,
    end: now + 3 * 24 * 60 * 60,
    snapshot: 'latest',
    metadata: {
      safeAddress: '',
      targetChainId: form.toChainId,
      routeSummary: {
        routeId: primaryRoute.id ?? null,
        routeSteps,
      },
      routeRequest: {
        fromChainId: form.fromChainId,
        toChainId: form.toChainId,
        fromTokenAddress: form.fromTokenAddress,
        toTokenAddress: form.toTokenAddress,
        fromAmount: form.fromAmount,
        fromAddress: walletAddress,
        toAddress: walletAddress,
      },
      routeResponseSummary: {
        routeId: primaryRoute.id ?? null,
        fromAmountUSD: primaryRoute.fromAmountUSD ?? quoteData?.estimate?.fromAmountUSD ?? null,
        toAmountUSD: primaryRoute.toAmountUSD ?? quoteData?.estimate?.toAmountUSD ?? null,
      },
    },
  };
}

export function StrategyPage() {
  const {address: connectedWalletAddress} = useWallet();
  const activeWalletAddress = connectedWalletAddress || DEFAULT_DEMO_ADDRESS;

  const chainsQuery = useLifiChains();
  const [form, setForm] = useState<StrategyFormState>(INITIAL_FORM);
  const [proposalInput, setProposalInput] = useState<Record<string, unknown> | null>(null);
  const [proposalPayload, setProposalPayload] = useState<SnapshotProposalPayload | null>(null);
  const [proposalResult, setProposalResult] = useState<unknown>(null);
  const [proposalError, setProposalError] = useState<string>();
  const [isPreparingProposal, setIsPreparingProposal] = useState(false);
  const [isSubmittingProposal, setIsSubmittingProposal] = useState(false);

  const chains = chainsQuery.data?.data.chains ?? [];

  useEffect(() => {
    if (chains.length === 0 || form.fromChainId) {
      return;
    }

    setForm((prev) => ({
      ...prev,
      fromChainId: String(chains[0].id),
      toChainId: String(chains[1]?.id ?? chains[0].id),
    }));
  }, [chains, form.fromChainId]);

  const tokenLookupChains = useMemo(
    () => [form.fromChainId, form.toChainId].filter(Boolean) as Array<number | string>,
    [form.fromChainId, form.toChainId],
  );
  const tokensQuery = useLifiTokens(tokenLookupChains, tokenLookupChains.length > 0);

  const tokenMap = tokensQuery.data?.data.tokens ?? {};
  const fromTokens = useMemo(() => tokenMap[form.fromChainId] ?? [], [tokenMap, form.fromChainId]);
  const toTokens = useMemo(() => tokenMap[form.toChainId] ?? [], [tokenMap, form.toChainId]);

  useEffect(() => {
    if (fromTokens.length === 0) {
      return;
    }

    if (!form.fromTokenAddress || !fromTokens.some((token) => token.address === form.fromTokenAddress)) {
      const next = findPreferredToken(fromTokens);
      if (next) {
        setForm((prev) => ({...prev, fromTokenAddress: next.address}));
      }
    }
  }, [fromTokens, form.fromTokenAddress]);

  useEffect(() => {
    if (toTokens.length === 0) {
      return;
    }

    if (!form.toTokenAddress || !toTokens.some((token) => token.address === form.toTokenAddress)) {
      const next = findPreferredToken(toTokens);
      if (next) {
        setForm((prev) => ({...prev, toTokenAddress: next.address}));
      }
    }
  }, [toTokens, form.toTokenAddress]);

  const selectedFromToken = fromTokens.find((token) => token.address === form.fromTokenAddress);
  const selectedToToken = toTokens.find((token) => token.address === form.toTokenAddress);

  const connectionQuery = useMemo<ConnectionsQuery>(
    () => ({
      fromChain: form.fromChainId || undefined,
      toChain: form.toChainId || undefined,
      fromToken: form.fromTokenAddress || undefined,
      toToken: form.toTokenAddress || undefined,
    }),
    [form.fromChainId, form.toChainId, form.fromTokenAddress, form.toTokenAddress],
  );

  const connectionsQuery = useLifiConnections(connectionQuery, Boolean(form.fromChainId && form.toChainId));
  const quoteMutation = useQuoteMutation();
  const routesMutation = useRoutesMutation();

  const canSubmit =
    Boolean(form.fromChainId) &&
    Boolean(form.toChainId) &&
    Boolean(form.fromTokenAddress) &&
    Boolean(form.toTokenAddress) &&
    Boolean(form.fromAmount);

  const submitQuote = () => {
    if (!canSubmit) {
      return;
    }

    const payload: QuoteQuery = {
      fromChain: form.fromChainId,
      toChain: form.toChainId,
      fromToken: form.fromTokenAddress,
      toToken: form.toTokenAddress,
      fromAmount: form.fromAmount,
      fromAddress: activeWalletAddress,
      toAddress: activeWalletAddress,
      order: 'CHEAPEST',
      slippage: 0.005,
    };

    quoteMutation.mutate(payload);
  };

  const submitRoutes = () => {
    if (!canSubmit) {
      return;
    }

    const payload: RoutesRequest = {
      fromChainId: form.fromChainId,
      toChainId: form.toChainId,
      fromTokenAddress: form.fromTokenAddress,
      toTokenAddress: form.toTokenAddress,
      fromAmount: form.fromAmount,
      fromAddress: activeWalletAddress,
      toAddress: activeWalletAddress,
    };

    routesMutation.mutate(payload);
  };

  const generateProposalPayload = async () => {
    try {
      setProposalError(undefined);
      setIsPreparingProposal(true);
      setProposalResult(null);

      const input = buildStrategyProposalInput({
        form,
        routes: routesMutation.data?.data.routes ?? [],
        walletAddress: activeWalletAddress,
        quoteData: quoteMutation.data?.data,
        selectedFromToken,
        selectedToToken,
      });

      setProposalInput(input);
      const preview = await previewSnapshotProposal(input);
      setProposalPayload(preview.payload);
    } catch (error) {
      setProposalPayload(null);
      setProposalError(error instanceof Error ? error.message : 'Failed to generate proposal payload');
    } finally {
      setIsPreparingProposal(false);
    }
  };

  const submitSnapshotProposal = async () => {
    if (!proposalPayload) {
      setProposalError('Please generate proposal payload first.');
      return;
    }

    try {
      setIsSubmittingProposal(true);
      setProposalError(undefined);
      const created = await createSnapshotProposal(proposalPayload);
      setProposalResult(created);
    } catch (error) {
      setProposalError(error instanceof Error ? error.message : 'Failed to submit snapshot proposal');
    } finally {
      setIsSubmittingProposal(false);
    }
  };

  if (chainsQuery.isPending || tokensQuery.isPending) {
    return <LoadingState title="Loading strategy prototype" lines={5} />;
  }

  const error = chainsQuery.error ?? tokensQuery.error;
  if (error) {
    return (
      <ErrorState
        title="Unable to load strategy metadata"
        message={error instanceof Error ? error.message : 'Unknown LI.FI error'}
      />
    );
  }

  const quoteData = quoteMutation.data?.data;
  const routes = routesMutation.data?.data.routes ?? [];
  const connections = connectionsQuery.data?.data.connections ?? [];
  const mutationError = quoteMutation.error ?? routesMutation.error;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Strategy"
        title="Yield Policy Builder"
        description="Prototype-first strategy page: policy inputs on the left, execution pipeline on the right."
        actions={
          <Link to="/history" className="aurora-button-secondary px-4 py-2 text-sm">
            View History
          </Link>
        }
      />

      <div className="grid gap-6 md:grid-cols-3">
        <GlassPanel className="p-6 md:p-8">
          <p className="aurora-kicker">Total Assets</p>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">
            {formatCurrency(parseNumeric(quoteData?.estimate?.fromAmountUSD) ?? 1_250_000)}
          </p>
          <p className="mt-2 text-sm font-medium text-on-surface-variant">Treasury policy canvas</p>
        </GlassPanel>
        <GlassPanel className="border-l-4 border-secondary p-6 md:p-8">
          <p className="aurora-kicker">Idle Funds</p>
          <p className="mt-2 text-3xl font-extrabold text-secondary">$500,000</p>
          <p className="mt-2 text-sm font-medium text-secondary-dim">Reserved for safe fallback</p>
        </GlassPanel>
        <GlassPanel className="border-l-4 border-primary p-6 md:p-8">
          <p className="aurora-kicker">Yielding Funds</p>
          <p className="mt-2 text-3xl font-extrabold text-primary">$750,000</p>
          <p className="mt-2 text-sm font-medium text-primary-dim">Active allocation lanes</p>
        </GlassPanel>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <GlassPanel className="space-y-6 p-6 md:p-8">
          <h2 className="text-2xl font-extrabold text-slate-900">Policy Inputs</h2>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="text-sm font-bold text-slate-900">
              From Chain
              <select
                className="aurora-input mt-2"
                value={form.fromChainId}
                onChange={(event) => setForm((prev) => ({...prev, fromChainId: event.target.value}))}
              >
                {chains.map((chain) => (
                  <option key={chain.id} value={String(chain.id)}>
                    {chain.name} ({chain.id})
                  </option>
                ))}
              </select>
            </label>

            <label className="text-sm font-bold text-slate-900">
              To Chain
              <select
                className="aurora-input mt-2"
                value={form.toChainId}
                onChange={(event) => setForm((prev) => ({...prev, toChainId: event.target.value}))}
              >
                {chains.map((chain) => (
                  <option key={chain.id} value={String(chain.id)}>
                    {chain.name} ({chain.id})
                  </option>
                ))}
              </select>
            </label>

            <label className="text-sm font-bold text-slate-900">
              Asset To Deploy
              <select
                className="aurora-input mt-2"
                value={form.fromTokenAddress}
                onChange={(event) => setForm((prev) => ({...prev, fromTokenAddress: event.target.value}))}
              >
                {fromTokens.map((token) => (
                  <option key={token.address} value={token.address}>
                    {token.symbol} ({shortenAddress(token.address)})
                  </option>
                ))}
              </select>
            </label>

            <label className="text-sm font-bold text-slate-900">
              Target Asset
              <select
                className="aurora-input mt-2"
                value={form.toTokenAddress}
                onChange={(event) => setForm((prev) => ({...prev, toTokenAddress: event.target.value}))}
              >
                {toTokens.map((token) => (
                  <option key={token.address} value={token.address}>
                    {token.symbol} ({shortenAddress(token.address)})
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block text-sm font-bold text-slate-900">
            Reserve Amount (raw)
            <input
              className="aurora-input mt-2"
              value={form.fromAmount}
              onChange={(event) => setForm((prev) => ({...prev, fromAmount: event.target.value.trim()}))}
            />
          </label>

          <div className="flex flex-wrap gap-3">
            <button
              className="aurora-button-primary px-5 py-2.5 text-sm"
              type="button"
              onClick={submitQuote}
              disabled={!canSubmit || quoteMutation.isPending}
            >
              {quoteMutation.isPending ? 'Running quote...' : 'Find Best Yield'}
            </button>
            <button
              className="aurora-button-secondary px-5 py-2.5 text-sm"
              type="button"
              onClick={submitRoutes}
              disabled={!canSubmit || routesMutation.isPending}
            >
              {routesMutation.isPending ? 'Running routes...' : 'Optimize All Assets'}
            </button>
          </div>

          {mutationError ? (
            <ErrorState
              title="Strategy request failed"
              message={mutationError instanceof Error ? mutationError.message : 'Unknown strategy error'}
            />
          ) : null}

          <div className="space-y-3">
            <h3 className="text-sm font-extrabold uppercase tracking-[0.14em] text-on-surface-variant">
              Recommended Strategies
            </h3>
            {routes.length === 0 ? (
              <EmptyState title="No routes yet" message="Run quote and routes to populate strategy candidates." />
            ) : (
              routes.slice(0, 3).map((route, index) => (
                <div key={route.id ?? index} className="rounded-2xl bg-white/45 p-4">
                  <p className="text-sm font-bold text-slate-900">Route #{index + 1}</p>
                  <p className="mt-1 text-xs font-medium text-on-surface-variant">
                    Steps: {route.steps?.length ?? 0} | To USD: {formatCurrency(parseNumeric(route.toAmountUSD))}
                  </p>
                </div>
              ))
            )}
          </div>

          <div className="space-y-3 rounded-2xl bg-white/35 p-4">
            <h3 className="text-sm font-extrabold uppercase tracking-[0.14em] text-on-surface-variant">
              Snapshot Proposal
            </h3>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                className="aurora-button-primary px-4 py-2 text-sm"
                onClick={generateProposalPayload}
                disabled={isPreparingProposal}
              >
                {isPreparingProposal ? 'Generating...' : 'Generate Payload'}
              </button>
              <button
                type="button"
                className="aurora-button-secondary px-4 py-2 text-sm"
                onClick={submitSnapshotProposal}
                disabled={!proposalPayload || isSubmittingProposal}
              >
                {isSubmittingProposal ? 'Submitting...' : 'Submit Snapshot'}
              </button>
            </div>

            {proposalError ? (
              <p className="text-sm font-semibold text-error">{proposalError}</p>
            ) : (
              <p className="text-xs font-medium text-on-surface-variant">
                Generate payload first, then submit to Snapshot with backend signer.
              </p>
            )}

            {proposalInput ? (
              <pre className="max-h-56 overflow-auto rounded-2xl bg-white/45 p-3 text-xs">
                {JSON.stringify(proposalInput, null, 2)}
              </pre>
            ) : null}

            {proposalResult ? (
              <pre className="max-h-56 overflow-auto rounded-2xl bg-white/45 p-3 text-xs">
                {JSON.stringify(proposalResult, null, 2)}
              </pre>
            ) : null}
          </div>
        </GlassPanel>

        <GlassPanel className="space-y-6 p-6 md:p-8">
          <h2 className="text-2xl font-extrabold text-slate-900">Execution Pipeline</h2>
          <div className="space-y-4">
            <div className="rounded-2xl bg-white/45 p-4">
              <p className="aurora-kicker">Step 1</p>
              <p className="mt-1 text-sm font-bold text-slate-900">Quote Generation</p>
              <p className="mt-2 text-xs font-medium text-on-surface-variant">
                {quoteData
                  ? `Estimated output: ${formatCurrency(parseNumeric(quoteData.estimate?.toAmountUSD))}`
                  : 'Waiting for quote request'}
              </p>
            </div>
            <div className="rounded-2xl bg-white/45 p-4">
              <p className="aurora-kicker">Step 2</p>
              <p className="mt-1 text-sm font-bold text-slate-900">Route Discovery</p>
              <p className="mt-2 text-xs font-medium text-on-surface-variant">
                {routes.length > 0 ? `${routes.length} route candidate(s) generated` : 'Waiting for routes request'}
              </p>
            </div>
            <div className="rounded-2xl bg-white/45 p-4">
              <p className="aurora-kicker">Step 3</p>
              <p className="mt-1 text-sm font-bold text-slate-900">Connection Check</p>
              <p className="mt-2 text-xs font-medium text-on-surface-variant">
                {connectionsQuery.isPending
                  ? 'Checking available lanes...'
                  : `${connections.length} connection(s) available`}
              </p>
            </div>
            <div className="rounded-2xl bg-white/45 p-4">
              <p className="aurora-kicker">Step 4</p>
              <p className="mt-1 text-sm font-bold text-slate-900">Snapshot Proposal</p>
              <p className="mt-2 text-xs font-medium text-on-surface-variant">
                {proposalPayload ? 'Payload ready for submit.' : 'Generate payload to continue.'}
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-white/35 p-4">
            <p className="aurora-kicker">Execution Context</p>
            <p className="mt-2 text-sm font-medium text-on-surface-variant">
              From: {shortenAddress(activeWalletAddress)} | To: {shortenAddress(activeWalletAddress)}
            </p>
            {!connectedWalletAddress ? (
              <p className="mt-2 text-xs font-semibold text-on-surface-variant">
                Wallet not connected. Using demo address for LI.FI requests.
              </p>
            ) : null}
          </div>
        </GlassPanel>
      </div>
    </div>
  );
}
