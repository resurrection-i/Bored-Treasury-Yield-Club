import {useEffect, useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
import {GlassPanel} from '@/components/aurora/GlassPanel';
import {PageHeader} from '@/components/aurora/PageHeader';
import {EmptyState} from '@/components/feedback/EmptyState';
import {ErrorState} from '@/components/feedback/ErrorState';
import {LoadingState} from '@/components/feedback/LoadingState';
import {DEFAULT_DEMO_ADDRESS, TREASURY_SAFE_ADDRESS} from '@/features/lifi/model/constants';
import {
  useCreateTreasuryAutomationProposal,
  useEarnVaults,
  useLifiChains,
  useLifiConnections,
  useLifiTokens,
  useQuoteMutation,
  useRoutesMutation,
  useTreasuryReport,
} from '@/features/lifi/api/hooks';
import type {ConnectionsQuery, EarnVault, QuoteQuery, QuoteResponse, RouteItem, RoutesRequest, Token} from '@/features/lifi/model/types';
import {writeGovernanceBridgeRecord, writeLastAutomationResult} from '@/lib/governance/bridge';
import {createSnapshotProposal, previewSnapshotProposal, type SnapshotProposalPayload} from '@/lib/snapshot/client';
import {formatCurrency, formatPercent, parseNumeric, shortenAddress} from '@/lib/utils';
import {useWallet} from '@/lib/wallet/useWallet';

const STABLECOIN_SYMBOLS = new Set(['USDC', 'USDT', 'USDS', 'DAI', 'USDE', 'FDUSD']);
const BLUE_CHIP_PROTOCOLS = new Set(['morpho-v1', 'aave-v3', 'pendle', 'euler-v2']);

interface StrategyFormState {
  fromChainId: string;
  toChainId: string;
  fromTokenAddress: string;
  toTokenAddress: string;
  fromAmount: string;
}

interface ProposalBuildArgs {
  form: StrategyFormState;
  policy: PolicyState;
  routes: RouteItem[];
  walletAddress: string;
  eligibleVaults: VaultEvaluation[];
  rejectedVaults: VaultEvaluation[];
  quoteData?: QuoteResponse;
  selectedFromToken?: Token;
  selectedToToken?: Token;
}

interface SnapshotCreateResult {
  ok?: boolean;
  proposal?: {
    id?: string;
    ipfs?: string;
  };
  signer?: string;
  hubUrl?: string;
}

interface PolicyState {
  stablecoinOnly: boolean;
  blueChipOnly: boolean;
  auditedOnly: boolean;
  minApy: string;
  minTvlUsd: string;
  minOutputUsd: string;
  minApySpread: string;
}

interface VaultEvaluation {
  vault: EarnVault;
  matched: boolean;
  reasons: string[];
}

interface ExecutionTimelineItem {
  id: string;
  label: string;
  title: string;
  details: string;
  done: boolean;
  href?: string;
}

const INITIAL_FORM: StrategyFormState = {
  fromChainId: '8453',
  toChainId: '42161',
  fromTokenAddress: '',
  toTokenAddress: '',
  fromAmount: '20000',
};

const INITIAL_POLICY: PolicyState = {
  stablecoinOnly: true,
  blueChipOnly: true,
  auditedOnly: true,
  minApy: '3',
  minTvlUsd: '1000000',
  minOutputUsd: '0.01',
  minApySpread: '2',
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
  policy,
  routes,
  walletAddress,
  eligibleVaults,
  rejectedVaults,
  quoteData,
  selectedFromToken,
  selectedToToken,
}: ProposalBuildArgs): Record<string, unknown> {
  const primaryRoute = routes[0];
  if (!primaryRoute) {
    throw new Error('Please generate routes first (Optimize All Assets).');
  }

  const selectedVault = eligibleVaults[0]?.vault;
  const now = Math.floor(Date.now() / 1000);
  const routeSteps = primaryRoute.steps?.length ?? 0;
  const fromSymbol = selectedFromToken?.symbol ?? 'FROM_TOKEN';
  const toSymbol = selectedToToken?.symbol ?? 'TO_TOKEN';

  return {
    title: `Treasury Yield Policy: ${fromSymbol} deployment to approved vaults`,
    body: [
      'Auto-generated treasury yield policy proposal.',
      '',
      `Treasury path: chain ${form.fromChainId} -> ${form.toChainId}`,
      `Reserve amount(raw): ${form.fromAmount}`,
      `Asset path: ${fromSymbol} -> ${toSymbol}`,
      `Policy: ${buildPolicyBadges(policy).join(' · ')}`,
      `Qualified vaults: ${eligibleVaults.length}`,
      `Rejected vaults reviewed: ${rejectedVaults.length}`,
      selectedVault
        ? `Primary eligible vault: ${selectedVault.name} (${selectedVault.protocol?.name || 'unknown'}) on ${selectedVault.network || 'target chain'} · APY ${getVaultApy(selectedVault).toFixed(2)}% · TVL ${formatCurrency(getVaultTvl(selectedVault))}`
        : 'Primary eligible vault: no vault matched the current treasury policy.',
      `Route steps: ${routeSteps}`,
      `Estimated toAmountUSD: ${primaryRoute.toAmountUSD ?? quoteData?.estimate?.toAmountUSD ?? 'N/A'}`,
      '',
      'If approved, this policy package can be forwarded to treasury execution through Safe + LI.FI.',
    ].join('\n'),
    discussion: '',
    choices: ['For', 'Against', 'Abstain'],
    start: now + 120,
    end: now + 3 * 24 * 60 * 60,
    snapshot: 'latest',
    metadata: {
      safeAddress: TREASURY_SAFE_ADDRESS,
      targetChainId: form.toChainId,
      policy: {
        stablecoinOnly: policy.stablecoinOnly,
        blueChipOnly: policy.blueChipOnly,
        auditedOnly: policy.auditedOnly,
        minApy: policy.minApy,
        minTvlUsd: policy.minTvlUsd,
        minOutputUsd: policy.minOutputUsd,
        minApySpread: policy.minApySpread,
        badges: buildPolicyBadges(policy),
      },
      selectedVault: selectedVault
        ? {
            address: selectedVault.address,
            name: selectedVault.name,
            protocol: selectedVault.protocol?.name || 'unknown',
            chainId: selectedVault.chainId,
            network: selectedVault.network,
            apy: getVaultApy(selectedVault),
            tvlUsd: getVaultTvl(selectedVault),
            redeemable: Boolean(selectedVault.isRedeemable),
            transactional: Boolean(selectedVault.isTransactional),
            whyMatched: eligibleVaults[0].reasons,
          }
        : null,
      eligibleVaults: eligibleVaults.slice(0, 3).map(({vault, reasons}) => ({
        address: vault.address,
        name: vault.name,
        protocol: vault.protocol?.name || 'unknown',
        chainId: vault.chainId,
        network: vault.network,
        apy: getVaultApy(vault),
        tvlUsd: getVaultTvl(vault),
        reasons,
      })),
      rejectedVaults: rejectedVaults.slice(0, 3).map(({vault, reasons}) => ({
        address: vault.address,
        name: vault.name,
        protocol: vault.protocol?.name || 'unknown',
        chainId: vault.chainId,
        network: vault.network,
        reasons,
      })),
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

function isSnapshotCreateResult(value: unknown): value is SnapshotCreateResult {
  return typeof value === 'object' && value !== null;
}

function resolveSnapshotFrontendBase(hubUrl?: string) {
  if (!hubUrl) {
    return 'https://testnet.snapshot.org';
  }

  if (hubUrl.includes('testnet.hub.snapshot.org')) {
    return 'https://testnet.snapshot.org';
  }

  if (hubUrl.includes('hub.snapshot.org')) {
    return 'https://snapshot.org';
  }

  return hubUrl.replace(/\/$/, '');
}

function normalizeProtocolName(name?: string) {
  return (name || '').trim().toLowerCase();
}

function getVaultApy(vault: EarnVault) {
  return Number(vault.analytics?.apy?.total ?? 0) || 0;
}

function getVaultTvl(vault: EarnVault) {
  return parseNumeric(vault.analytics?.tvl?.usd) ?? 0;
}

function normalizeSafeValue(value?: string | number | bigint | null) {
  if (typeof value === 'bigint') {
    return value.toString();
  }

  const text = String(value ?? '').trim();
  if (!text) {
    return '0';
  }

  if (/^0x[0-9a-f]+$/i.test(text)) {
    return BigInt(text).toString();
  }

  return text;
}

function getUnderlyingSymbols(vault: EarnVault) {
  return (vault.underlyingTokens || []).map((token) => token.symbol?.toUpperCase()).filter(Boolean) as string[];
}

function evaluateVault(vault: EarnVault, policy: PolicyState, selectedToToken?: Token): VaultEvaluation {
  const reasons: string[] = [];
  const protocolName = normalizeProtocolName(vault.protocol?.name);
  const underlyingSymbols = getUnderlyingSymbols(vault);
  const selectedSymbol = selectedToToken?.symbol?.toUpperCase();
  const apy = getVaultApy(vault);
  const tvl = getVaultTvl(vault);

  if (policy.stablecoinOnly) {
    const stable = underlyingSymbols.length > 0 && underlyingSymbols.every((symbol) => STABLECOIN_SYMBOLS.has(symbol));
    reasons.push(stable ? `Stablecoin policy matched (${underlyingSymbols.join(', ')})` : `Rejected: non-stablecoin underlying (${underlyingSymbols.join(', ') || 'unknown'})`);
  }

  if (policy.blueChipOnly) {
    reasons.push(BLUE_CHIP_PROTOCOLS.has(protocolName) ? `Blue-chip protocol matched (${vault.protocol?.name || 'unknown'})` : `Rejected: protocol ${vault.protocol?.name || 'unknown'} not in treasury allowlist`);
  }

  if (policy.auditedOnly) {
    reasons.push(BLUE_CHIP_PROTOCOLS.has(protocolName) ? 'Audited policy proxy matched via curated protocol allowlist' : 'Rejected: no audited-policy proxy match');
  }

  const minApy = parseNumeric(policy.minApy) ?? 0;
  reasons.push(apy >= minApy ? `APY ${apy.toFixed(2)}% >= ${minApy.toFixed(2)}%` : `Rejected: APY ${apy.toFixed(2)}% < ${minApy.toFixed(2)}%`);

  const minTvl = parseNumeric(policy.minTvlUsd) ?? 0;
  reasons.push(tvl >= minTvl ? `TVL ${formatCurrency(tvl)} >= ${formatCurrency(minTvl)}` : `Rejected: TVL ${formatCurrency(tvl)} < ${formatCurrency(minTvl)}`);

  if (selectedSymbol) {
    reasons.push(underlyingSymbols.includes(selectedSymbol) ? `Underlying matches target asset (${selectedSymbol})` : `Rejected: underlying does not match target asset (${selectedSymbol})`);
  }

  reasons.push(vault.isTransactional ? 'Composer-ready transactional vault' : 'Rejected: not transactional');

  return {vault, matched: !reasons.some((reason) => reason.startsWith('Rejected:')), reasons};
}

function buildPolicyBadges(policy: PolicyState) {
  const badges: string[] = [];
  if (policy.stablecoinOnly) badges.push('Stablecoin only');
  if (policy.blueChipOnly) badges.push('Blue-chip protocols');
  if (policy.auditedOnly) badges.push('Audited proxy');
  badges.push(`Min APY ${parseNumeric(policy.minApy)?.toFixed(1) ?? '0.0'}%`);
  badges.push(`Min TVL ${formatCurrency(parseNumeric(policy.minTvlUsd))}`);
  badges.push(`Min output ${formatCurrency(parseNumeric(policy.minOutputUsd))}`);
  badges.push(`Trigger spread ${parseNumeric(policy.minApySpread)?.toFixed(1) ?? '0.0'}%`);
  return badges;
}

export function StrategyPage() {
  const {address: connectedWalletAddress} = useWallet();
  const activeWalletAddress = connectedWalletAddress || DEFAULT_DEMO_ADDRESS;

  const chainsQuery = useLifiChains();
  const treasuryQuery = useTreasuryReport(TREASURY_SAFE_ADDRESS);
  const automationMutation = useCreateTreasuryAutomationProposal();
  const [form, setForm] = useState<StrategyFormState>(INITIAL_FORM);
  const [policy, setPolicy] = useState<PolicyState>(INITIAL_POLICY);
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

  const vaultsQuery = useEarnVaults(
    {
      chainId: form.toChainId,
      limit: 24,
    },
    Boolean(form.toChainId),
  );

  const vaultEvaluations = useMemo(() => {
    const vaults = vaultsQuery.data?.data.data ?? [];
    return vaults.map((vault) => evaluateVault(vault, policy, selectedToToken));
  }, [vaultsQuery.data, policy, selectedToToken]);

  const eligibleVaults = useMemo(
    () => vaultEvaluations.filter((entry) => entry.matched).sort((a, b) => getVaultApy(b.vault) - getVaultApy(a.vault)),
    [vaultEvaluations],
  );
  const rejectedVaults = useMemo(() => vaultEvaluations.filter((entry) => !entry.matched), [vaultEvaluations]);

  const proposalCreateResult = isSnapshotCreateResult(proposalResult) ? proposalResult : null;
  const proposalId = proposalCreateResult?.proposal?.id;
  const proposalIpfs = proposalCreateResult?.proposal?.ipfs;
  const proposalSigner = proposalCreateResult?.signer;
  const snapshotProposalUrl = proposalId
    ? `${resolveSnapshotFrontendBase(proposalCreateResult?.hubUrl)}/#/${proposalPayload?.space}/proposal/${proposalId}`
    : null;
  const routeSummary = proposalPayload?.metadata?.routeSummary as
    | {routeId?: string; routeSteps?: number}
    | undefined;
  const routeResponseSummary = proposalPayload?.metadata?.routeResponseSummary as
    | {fromAmountUSD?: string | number | null; toAmountUSD?: string | number | null}
    | undefined;
  const policyRules = buildPolicyBadges(policy);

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
        policy,
        routes: routesMutation.data?.data.routes ?? [],
        walletAddress: activeWalletAddress,
        eligibleVaults,
        rejectedVaults,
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
      const createdProposal = (created.proposal as {id?: string; ipfs?: string} | undefined) ?? undefined;

      if (quoteData?.transactionRequest && bestEligibleVault && treasuryReport?.currentYieldingPosition) {
        writeGovernanceBridgeRecord({
          proposalId: createdProposal?.id,
          proposalIpfs: createdProposal?.ipfs,
          proposalTitle: proposalPayload.title,
          proposalSpace: proposalPayload.space,
          proposer: created.signer,
          createdAt: new Date().toISOString(),
          status: 'submitted',
          approvalRule: {
            totalVoters: 3,
            requiredForVotes: 2,
          },
          safePayload: {
            to: quoteData.transactionRequest.to,
            data: quoteData.transactionRequest.data,
            value: normalizeSafeValue(quoteData.transactionRequest.value),
          },
          trigger: {
            threshold: minApySpread,
            currentApy: currentYieldingApy,
            targetApy: bestEligibleVaultApy,
            spread: liveApySpread,
            currentLabel: currentYieldingLabel,
            targetLabel: `${bestEligibleVault.name} · ${bestEligibleVault.protocol?.name || 'unknown'}`,
          },
        });
      }
    } catch (error) {
      setProposalError(error instanceof Error ? error.message : 'Failed to submit snapshot proposal');
    } finally {
      setIsSubmittingProposal(false);
    }
  };

  const createPendingSafeProposal = async () => {
    if (!quoteData?.transactionRequest || !automationReady || !bestEligibleVault) {
      return;
    }

    const payload = {
      safePayload: {
        to: quoteData.transactionRequest.to,
        data: quoteData.transactionRequest.data,
        value: normalizeSafeValue(quoteData.transactionRequest.value),
      },
      trigger: {
        threshold: minApySpread,
        currentApy: currentYieldingApy,
        targetApy: bestEligibleVaultApy,
        spread: liveApySpread,
        currentLabel: currentYieldingLabel,
        targetLabel: `${bestEligibleVault.name} · ${bestEligibleVault.protocol?.name || 'unknown'}`,
      },
    };

    const result = await automationMutation.mutateAsync(payload);
    writeLastAutomationResult({
      ...result.data,
      address: TREASURY_SAFE_ADDRESS,
    });
  };

  if (chainsQuery.isPending || tokensQuery.isPending || vaultsQuery.isPending || treasuryQuery.isPending) {
    return <LoadingState title="Loading treasury policy manager" lines={6} />;
  }

  const error = chainsQuery.error ?? tokensQuery.error ?? vaultsQuery.error ?? treasuryQuery.error;
  if (error) {
    return (
      <ErrorState
        title="Unable to load strategy metadata"
        message={error instanceof Error ? error.message : 'Unknown LI.FI error'}
      />
    );
  }

  const treasuryReport = treasuryQuery.data?.data.report;
  const quoteData = quoteMutation.data?.data;
  const rawRoutes = routesMutation.data?.data.routes ?? [];
  const routes = rawRoutes.filter((route) => {
    const minOutput = parseNumeric(policy.minOutputUsd) ?? 0;
    return (parseNumeric(route.toAmountUSD) ?? 0) >= minOutput;
  });
  const currentYieldingApy = treasuryReport?.currentYieldingPosition?.apy ?? 0;
  const currentYieldingLabel = treasuryReport?.currentYieldingPosition
    ? `${treasuryReport.currentYieldingPosition.venueLabel} · ${treasuryReport.currentYieldingPosition.assetSymbol}`
    : undefined;
  const bestEligibleVault = eligibleVaults[0]?.vault;
  const bestEligibleVaultApy = bestEligibleVault ? getVaultApy(bestEligibleVault) : 0;
  const minApySpread = parseNumeric(policy.minApySpread) ?? 0;
  const liveApySpread = bestEligibleVaultApy - currentYieldingApy;
  const automationProposal = automationMutation.data?.data.proposal;
  const safeAppUrl = automationProposal?.safeAddress
    ? `https://app.safe.global/home?safe=base:${automationProposal.safeAddress}`
    : null;
  const automationReady =
    Boolean(treasuryReport?.currentYieldingPosition) &&
    Boolean(bestEligibleVault) &&
    liveApySpread >= minApySpread &&
    Boolean(quoteData?.transactionRequest?.to && quoteData?.transactionRequest?.data);
  const connections = connectionsQuery.data?.data.connections ?? [];
  const mutationError = quoteMutation.error ?? routesMutation.error ?? automationMutation.error;
  const executionTimeline: ExecutionTimelineItem[] = [
    {
      id: 'policy',
      label: 'Policy',
      title: eligibleVaults.length > 0 ? 'Policy-qualified vaults discovered' : 'Policy filter waiting for candidates',
      details: eligibleVaults.length > 0 ? `${eligibleVaults.length} vault(s) matched treasury policy on chain ${form.toChainId}.` : 'Adjust policy or fetch vault candidates to continue.',
      done: eligibleVaults.length > 0,
    },
    {
      id: 'payload',
      label: 'Governance',
      title: proposalPayload ? 'Snapshot payload prepared' : 'Snapshot payload pending',
      details: proposalPayload ? `Policy package mapped to Safe ${shortenAddress(TREASURY_SAFE_ADDRESS)} with eligible vault context.` : 'Generate payload to package route + vault policy as a proposal.',
      done: Boolean(proposalPayload),
    },
    {
      id: 'snapshot',
      label: 'Snapshot',
      title: proposalId ? 'Proposal created on Snapshot' : 'Submit proposal to Snapshot',
      details: proposalId ? `Proposal ${shortenAddress(proposalId)} created by ${shortenAddress(proposalSigner)}.` : 'Use backend signer to create the governance vote.',
      done: Boolean(proposalId),
    },
    {
      id: 'approve',
      label: 'Safe',
      title: automationProposal ? 'Pending Safe proposal created' : 'Safe proposal awaiting trigger',
      details: automationProposal
        ? `Safe proposal ${shortenAddress(automationProposal.safeTxHash)} is now waiting for signer approvals.`
        : automationReady
          ? 'Trigger is satisfied. Create the pending Safe proposal from the automation panel.'
          : 'The APY spread rule has not fired yet for the current treasury baseline.',
      done: Boolean(automationProposal),
    },
    {
      id: 'execute',
      label: 'Execution',
      title: automationProposal ? 'Execution ready after Safe approvals' : 'Execution handoff pending',
      details: eligibleVaults[0]
        ? `Next destination is ${eligibleVaults[0].vault.name}. Once Safe signatures clear, the LI.FI payload can be executed.`
        : 'No eligible vault is selected yet for execution.',
      done: Boolean(automationProposal),
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Yield Builder"
        title="DAO Yield Policy Manager"
        description="Compare the live treasury baseline against policy-qualified vaults, then turn the winner into governance and Safe actions."
        actions={
          <>
            <Link to="/dashboard" className="aurora-button-secondary px-4 py-2 text-sm">
              Treasury Dashboard
            </Link>
            <Link to="/history" className="aurora-button-primary px-4 py-2 text-sm">
              Execution Result
            </Link>
          </>
        }
      />

      <div className="grid gap-6 md:grid-cols-3">
        <GlassPanel className="p-6 md:p-8">
          <p className="aurora-kicker">Policy-Scoped TVL</p>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">
            {formatCurrency(eligibleVaults.reduce((sum, entry) => sum + getVaultTvl(entry.vault), 0))}
          </p>
          <p className="mt-2 text-sm font-medium text-on-surface-variant">Across matched treasury vault candidates</p>
        </GlassPanel>
        <GlassPanel className="border-l-4 border-secondary p-6 md:p-8">
          <p className="aurora-kicker">Liquid Treasury Reserve</p>
          <p className="mt-2 text-3xl font-extrabold text-secondary">{formatCurrency(treasuryReport?.idleValueUsd)}</p>
          <p className="mt-2 text-sm font-medium text-secondary-dim">Live idle capital available for redeployment</p>
        </GlassPanel>
        <GlassPanel className="border-l-4 border-primary p-6 md:p-8">
          <p className="aurora-kicker">APY Spread Trigger</p>
          <p className="mt-2 text-3xl font-extrabold text-primary">{formatPercent(liveApySpread)}</p>
          <p className="mt-2 text-sm font-medium text-primary-dim">
            {automationReady ? 'Trigger met for a Safe proposal' : `Needs ${formatPercent(minApySpread)} spread over the live position`}
          </p>
        </GlassPanel>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <GlassPanel className="space-y-6 p-6 md:p-8">
          <h2 className="text-2xl font-extrabold text-slate-900">Treasury Policy Inputs</h2>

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

          <div className="grid gap-4 md:grid-cols-4">
            <label className="block text-sm font-bold text-slate-900">
              Deploy Amount (raw)
              <input
                className="aurora-input mt-2"
                value={form.fromAmount}
                onChange={(event) => setForm((prev) => ({...prev, fromAmount: event.target.value.trim()}))}
              />
            </label>

            <label className="block text-sm font-bold text-slate-900">
              Min APY (%)
              <input
                className="aurora-input mt-2"
                value={policy.minApy}
                onChange={(event) => setPolicy((prev) => ({...prev, minApy: event.target.value.trim()}))}
              />
            </label>

            <label className="block text-sm font-bold text-slate-900">
              Min TVL (USD)
              <input
                className="aurora-input mt-2"
                value={policy.minTvlUsd}
                onChange={(event) => setPolicy((prev) => ({...prev, minTvlUsd: event.target.value.trim()}))}
              />
            </label>

            <label className="block text-sm font-bold text-slate-900">
              Trigger Spread (%)
              <input
                className="aurora-input mt-2"
                value={policy.minApySpread}
                onChange={(event) => setPolicy((prev) => ({...prev, minApySpread: event.target.value.trim()}))}
              />
            </label>
          </div>

          <div className="rounded-2xl border border-white/70 bg-white/45 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-extrabold uppercase tracking-[0.14em] text-on-surface-variant">Policy Rules</h3>
                <p className="mt-2 text-sm font-medium text-on-surface-variant">These treasury constraints determine which Earn vaults are eligible for deployment.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {policyRules.map((rule) => (
                  <span key={rule} className="rounded-full bg-teal-950/8 px-3 py-1 text-xs font-bold text-teal-800">
                    {rule}
                  </span>
                ))}
              </div>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-4">
              <button
                type="button"
                onClick={() => setPolicy((prev) => ({...prev, stablecoinOnly: !prev.stablecoinOnly}))}
                className={`rounded-2xl border px-4 py-3 text-left text-sm font-bold transition ${policy.stablecoinOnly ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : 'border-slate-200 bg-white/60 text-slate-700'}`}
              >
                Stablecoin Only
              </button>
              <button
                type="button"
                onClick={() => setPolicy((prev) => ({...prev, blueChipOnly: !prev.blueChipOnly}))}
                className={`rounded-2xl border px-4 py-3 text-left text-sm font-bold transition ${policy.blueChipOnly ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : 'border-slate-200 bg-white/60 text-slate-700'}`}
              >
                Blue-chip Protocols
              </button>
              <button
                type="button"
                onClick={() => setPolicy((prev) => ({...prev, auditedOnly: !prev.auditedOnly}))}
                className={`rounded-2xl border px-4 py-3 text-left text-sm font-bold transition ${policy.auditedOnly ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : 'border-slate-200 bg-white/60 text-slate-700'}`}
              >
                Audited Proxy
              </button>
              <label className="rounded-2xl border border-slate-200 bg-white/60 px-4 py-3 text-left text-sm font-bold text-slate-700">
                Min Output (USD)
                <input
                  className="mt-2 w-full bg-transparent text-sm font-semibold outline-none"
                  value={policy.minOutputUsd}
                  onChange={(event) => setPolicy((prev) => ({...prev, minOutputUsd: event.target.value.trim()}))}
                />
              </label>
            </div>
          </div>

          <div className="rounded-2xl bg-white/35 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-extrabold uppercase tracking-[0.14em] text-on-surface-variant">Live Treasury Baseline</h3>
                <p className="mt-2 text-sm font-medium text-on-surface-variant">
                  Compare the current deployed APY against the best policy-qualified vault before creating the next Safe action.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className="rounded-full bg-slate-900/6 px-3 py-1 text-xs font-bold text-slate-700">
                  Current {formatPercent(currentYieldingApy)}
                </span>
                <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                  Best candidate {formatPercent(bestEligibleVaultApy)}
                </span>
              </div>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <div className="rounded-2xl bg-white/55 p-4">
                <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Current Position</p>
                <p className="mt-2 text-sm font-bold text-slate-900">{currentYieldingLabel ?? 'No live yielding baseline yet'}</p>
              </div>
              <div className="rounded-2xl bg-white/55 p-4">
                <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Automation Rule</p>
                <p className="mt-2 text-sm font-bold text-slate-900">
                  {automationReady
                    ? `Spread ${formatPercent(liveApySpread)} crossed the ${formatPercent(minApySpread)} trigger.`
                    : `Needs ${formatPercent(minApySpread)} spread before a Safe proposal is created.`}
                </p>
              </div>
            </div>
          </div>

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

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-3">
              <h3 className="text-sm font-extrabold uppercase tracking-[0.14em] text-on-surface-variant">Eligible Vaults</h3>
              {eligibleVaults.length === 0 ? (
                <EmptyState title="No vaults matched" message="Relax one policy rule or switch target chain / asset to surface candidates." />
              ) : (
                eligibleVaults.slice(0, 3).map(({vault, reasons}, index) => (
                  <div key={vault.address} className="rounded-2xl bg-white/45 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-slate-900">{index + 1}. {vault.name}</p>
                        <p className="mt-1 text-xs font-semibold text-on-surface-variant">{vault.protocol?.name || 'unknown'} · {vault.network || `chain ${vault.chainId}`}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-black text-emerald-700">{getVaultApy(vault).toFixed(2)}%</p>
                        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">APY</p>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <span className="rounded-full bg-slate-900/6 px-3 py-1 text-[11px] font-bold text-slate-700">TVL {formatCurrency(getVaultTvl(vault))}</span>
                      <span className="rounded-full bg-slate-900/6 px-3 py-1 text-[11px] font-bold text-slate-700">Redeemable {vault.isRedeemable ? 'Yes' : 'No'}</span>
                      <span className="rounded-full bg-slate-900/6 px-3 py-1 text-[11px] font-bold text-slate-700">{getUnderlyingSymbols(vault).join(', ') || 'Unknown underlying'}</span>
                    </div>
                    <ul className="mt-3 space-y-1 text-xs font-medium text-on-surface-variant">
                      {reasons.slice(0, 3).map((reason) => (
                        <li key={reason}>• {reason}</li>
                      ))}
                    </ul>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-extrabold uppercase tracking-[0.14em] text-on-surface-variant">Rejected by Policy</h3>
              {rejectedVaults.length === 0 ? (
                <EmptyState title="No rejected vaults" message="Current policy is permissive enough that all fetched vaults passed." />
              ) : (
                rejectedVaults.slice(0, 3).map(({vault, reasons}) => (
                  <div key={vault.address} className="rounded-2xl border border-rose-100 bg-rose-50/80 p-4">
                    <p className="text-sm font-bold text-slate-900">{vault.name}</p>
                    <p className="mt-1 text-xs font-semibold text-on-surface-variant">{vault.protocol?.name || 'unknown'} · {vault.network || `chain ${vault.chainId}`}</p>
                    <ul className="mt-3 space-y-1 text-xs font-medium text-rose-900/80">
                      {reasons.filter((reason) => reason.startsWith('Rejected:')).slice(0, 3).map((reason) => (
                        <li key={reason}>• {reason}</li>
                      ))}
                    </ul>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-extrabold uppercase tracking-[0.14em] text-on-surface-variant">Recommended Strategies</h3>
            {routes.length === 0 ? (
              <EmptyState title="No routes yet" message="Run quote and routes to populate strategy candidates." />
            ) : (
              routes.slice(0, 3).map((route, index) => (
                <div key={route.id ?? index} className="rounded-2xl bg-white/45 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-slate-900">Route #{index + 1}</p>
                      <p className="mt-1 text-xs font-medium text-on-surface-variant">Steps: {route.steps?.length ?? 0} · To USD: {formatCurrency(parseNumeric(route.toAmountUSD))}</p>
                    </div>
                    <span className="rounded-full bg-teal-950/8 px-3 py-1 text-[11px] font-bold text-teal-800">Policy-fit route</span>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="space-y-3 rounded-2xl bg-white/35 p-4">
            <h3 className="text-sm font-extrabold uppercase tracking-[0.14em] text-on-surface-variant">Automation Trigger</h3>
            <p className="text-sm font-medium text-on-surface-variant">
              Minimal automation rule: when a policy-qualified vault beats the current treasury APY by the configured spread, generate a pending Safe proposal.
            </p>
            <div className="grid gap-3 md:grid-cols-3">
              <div className="rounded-2xl bg-white/65 p-4">
                <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Current APY</p>
                <p className="mt-2 text-sm font-bold text-slate-900">{formatPercent(currentYieldingApy)}</p>
              </div>
              <div className="rounded-2xl bg-white/65 p-4">
                <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Best Candidate</p>
                <p className="mt-2 text-sm font-bold text-emerald-700">{formatPercent(bestEligibleVaultApy)}</p>
              </div>
              <div className="rounded-2xl bg-white/65 p-4">
                <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Spread</p>
                <p className="mt-2 text-sm font-bold text-slate-900">{formatPercent(liveApySpread)}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                className="aurora-button-primary px-4 py-2 text-sm"
                onClick={() => void createPendingSafeProposal()}
                disabled={!automationReady || automationMutation.isPending}
              >
                {automationMutation.isPending ? 'Creating Safe proposal...' : 'Create Pending Safe Proposal'}
              </button>
              <span className={`rounded-full px-3 py-1 text-xs font-bold ${automationReady ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'}`}>
                {automationReady ? 'Trigger met' : 'Trigger not met'}
              </span>
            </div>
              {automationProposal ? (
                <div className="rounded-2xl border border-emerald-200/70 bg-emerald-50/90 p-4">
                  <p className="text-xs font-black uppercase tracking-[0.16em] text-emerald-700">Safe Proposal Created</p>
                  <p className="mt-2 text-sm font-bold text-slate-900">Hash {shortenAddress(automationProposal.safeTxHash)}</p>
                  <p className="mt-2 text-xs font-medium text-slate-600">
                    Step 3 complete: pending signature collection on Safe {shortenAddress(automationProposal.safeAddress)}.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-3">
                    {safeAppUrl ? (
                      <a href={safeAppUrl} target="_blank" rel="noreferrer" className="aurora-button-primary px-4 py-2 text-sm">
                        Open Safe
                      </a>
                    ) : null}
                    <Link to="/history" className="aurora-button-secondary px-4 py-2 text-sm">
                      Open Execution Result
                    </Link>
                  </div>
                </div>
              ) : null}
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

            {proposalPayload ? (
              <div className="rounded-3xl border border-emerald-200/70 bg-gradient-to-br from-white/80 via-emerald-50/80 to-cyan-50/70 p-5 shadow-[0_24px_60px_-42px_rgba(15,118,110,0.55)]">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-700">Proposal Draft Ready</p>
                    <h4 className="mt-2 text-xl font-extrabold text-slate-900">{proposalPayload.title}</h4>
                    <p className="mt-2 max-w-2xl text-sm font-medium text-slate-600">
                      Governance payload now includes treasury policy, matched vaults, and execution-ready route context.
                    </p>
                  </div>
                  <div className="rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-white">
                    {proposalResult ? 'Submitted' : 'Ready to Submit'}
                  </div>
                </div>

                <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                  <div className="rounded-2xl bg-white/80 p-4">
                    <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Snapshot Space</p>
                    <p className="mt-2 text-sm font-bold text-slate-900">{proposalPayload.space}</p>
                  </div>
                  <div className="rounded-2xl bg-white/80 p-4">
                    <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Safe Treasury</p>
                    <p className="mt-2 text-sm font-bold text-slate-900">
                      {shortenAddress(String((proposalPayload.metadata?.safeAddress as string | undefined) ?? TREASURY_SAFE_ADDRESS))}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white/80 p-4">
                    <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Target Chain</p>
                    <p className="mt-2 text-sm font-bold text-slate-900">{String(proposalPayload.metadata?.targetChainId ?? '--')}</p>
                  </div>
                  <div className="rounded-2xl bg-white/80 p-4">
                    <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Matched Vaults</p>
                    <p className="mt-2 text-sm font-bold text-slate-900">
                      {eligibleVaults.length}
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  <div className="rounded-2xl bg-slate-950/[0.04] p-4">
                    <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Primary Vault</p>
                    <p className="mt-2 text-sm font-semibold text-slate-900">
                      {eligibleVaults[0] ? `${eligibleVaults[0].vault.name} · ${eligibleVaults[0].vault.protocol?.name || 'unknown'}` : 'No eligible vault selected'}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-slate-950/[0.04] p-4">
                    <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Route Summary</p>
                    <p className="mt-2 text-sm font-semibold text-slate-900">
                      {routeSummary?.routeSteps ?? 0} step(s) · {routeSummary?.routeId ? shortenAddress(routeSummary.routeId) : 'No route id'}
                    </p>
                  </div>
                </div>

                {proposalResult ? (
                  <div className="mt-5 rounded-3xl border border-emerald-300/70 bg-emerald-50/90 p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-700">Snapshot Submitted</p>
                        <h5 className="mt-2 text-lg font-extrabold text-slate-900">Step 1 complete: policy submitted to Snapshot</h5>
                        <p className="mt-2 text-sm font-medium text-slate-600">
                          Next: open Snapshot, collect 2 For votes, then return to Governance Bridge to create the Safe proposal.
                        </p>
                      </div>
                      <div className="rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-white">
                        Live
                      </div>
                    </div>

                    <div className="mt-4 grid gap-3 md:grid-cols-4">
                      <div className="rounded-2xl bg-white/90 p-4">
                        <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Proposal ID</p>
                        <p className="mt-2 break-all text-sm font-bold text-slate-900">{proposalId ?? '--'}</p>
                      </div>
                      <div className="rounded-2xl bg-white/90 p-4">
                        <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Signer</p>
                        <p className="mt-2 text-sm font-bold text-slate-900">{shortenAddress(proposalSigner)}</p>
                      </div>
                      <div className="rounded-2xl bg-white/90 p-4">
                        <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">IPFS</p>
                        <p className="mt-2 break-all text-sm font-bold text-slate-900">{proposalIpfs ?? '--'}</p>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-3">
                      {snapshotProposalUrl ? (
                        <a href={snapshotProposalUrl} target="_blank" rel="noreferrer" className="aurora-button-primary px-4 py-2 text-sm">
                          Open Snapshot Vote
                        </a>
                      ) : null}
                      <Link to="/governance-history" className="aurora-button-secondary px-4 py-2 text-sm">
                        Open Governance Bridge
                      </Link>
                      <Link to="/history" className="aurora-button-primary px-4 py-2 text-sm">
                        Open Execution Result
                      </Link>
                    </div>
                  </div>
                ) : null}

                <details className="mt-5 rounded-2xl bg-white/70 p-4">
                  <summary className="cursor-pointer text-sm font-bold text-slate-900">Raw payload details</summary>
                  <div className="mt-4 grid gap-4 xl:grid-cols-2">
                    {proposalInput ? (
                      <pre className="max-h-56 overflow-auto rounded-2xl bg-slate-950 px-4 py-3 text-xs text-slate-100">
                        {JSON.stringify(proposalInput, null, 2)}
                      </pre>
                    ) : null}
                    {proposalResult ? (
                      <pre className="max-h-56 overflow-auto rounded-2xl bg-slate-950 px-4 py-3 text-xs text-slate-100">
                        {JSON.stringify(proposalResult, null, 2)}
                      </pre>
                    ) : (
                      <pre className="max-h-56 overflow-auto rounded-2xl bg-slate-950 px-4 py-3 text-xs text-slate-100">
                        {JSON.stringify(proposalPayload, null, 2)}
                      </pre>
                    )}
                  </div>
                </details>
              </div>
            ) : null}
          </div>
        </GlassPanel>

        <GlassPanel className="space-y-6 p-6 md:p-8">
          <h2 className="text-2xl font-extrabold text-slate-900">Execution Pipeline</h2>
          <div className="space-y-4">
            {executionTimeline.map((item, index) => (
              <div
                key={item.id}
                className={`rounded-2xl border p-4 ${item.done ? 'border-emerald-200 bg-emerald-50/80' : index === 0 || executionTimeline[index - 1]?.done ? 'border-teal-200 bg-teal-50/70' : 'border-slate-200 bg-white/55'}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">{item.label}</p>
                    <p className="mt-1 text-sm font-bold text-slate-900">{index + 1}. {item.title}</p>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-[11px] font-black uppercase tracking-[0.14em] ${item.done ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'}`}>
                    {item.done ? 'done' : 'next'}
                  </span>
                </div>
                <p className="mt-2 text-xs font-medium text-on-surface-variant">{item.details}</p>
                {item.href ? (
                  <a href={item.href} target="_blank" rel="noreferrer" className="mt-3 inline-block text-xs font-bold text-primary">
                    View on explorer
                  </a>
                ) : null}
              </div>
            ))}
          </div>

          <div className="rounded-2xl bg-white/35 p-4">
            <p className="aurora-kicker">Execution Context</p>
            <p className="mt-2 text-sm font-medium text-on-surface-variant">
              Strategy wallet: {shortenAddress(activeWalletAddress)} | Treasury Safe: {shortenAddress(TREASURY_SAFE_ADDRESS)}
            </p>
            <p className="mt-2 text-xs font-semibold text-on-surface-variant">
              {connectionsQuery.isPending
                ? 'Checking available lanes...'
                : `${connections.length} connection(s) available between the selected chains.`}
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





