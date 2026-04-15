import {RefreshCw} from 'lucide-react';
import {useEffect, useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
import {GlassPanel} from '@/components/aurora/GlassPanel';
import {PageHeader} from '@/components/aurora/PageHeader';
import {EmptyState} from '@/components/feedback/EmptyState';
import {ErrorState} from '@/components/feedback/ErrorState';
import {LoadingState} from '@/components/feedback/LoadingState';
import {DEFAULT_DEMO_ADDRESS, TREASURY_SAFE_ADDRESS} from '@/features/lifi/model/constants';
import {
  useEarnVaults,
  useLifiChains,
  useLifiConnections,
  useLifiTokens,
  useQuoteMutation,
  useTreasuryReport,
} from '@/features/lifi/api/hooks';
import type {ConnectionsQuery, EarnVault, QuoteQuery, QuoteResponse, Token} from '@/features/lifi/model/types';
import {clearLastAutomationResult, writeGovernanceBridgeRecord} from '@/lib/governance/bridge';
import {createSnapshotProposal, previewSnapshotProposal, type SnapshotProposalPayload} from '@/lib/snapshot/client';
import {formatCurrency, formatPercent, parseNumeric, shortenAddress} from '@/lib/utils';
import {useWallet} from '@/lib/wallet/useWallet';

const STABLECOIN_SYMBOLS = new Set(['USDC', 'USDT', 'USDS', 'DAI', 'USDE', 'FDUSD']);
const BLUE_CHIP_PROTOCOLS = new Set(['morpho-v1', 'aave-v3', 'pendle', 'euler-v2']);
const DEMO_SNAPSHOT_START_DELAY_SEC = 0;
const DEMO_SNAPSHOT_VOTING_WINDOW_SEC = 120;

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
  walletAddress: string;
  eligibleVaults: VaultEvaluation[];
  rejectedVaults: VaultEvaluation[];
  selectedVaultEvaluation?: VaultEvaluation;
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
  morphoOnly: boolean;
  redeemableOnly: boolean;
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
}

const INITIAL_FORM: StrategyFormState = {
  fromChainId: '8453',
  toChainId: '42161',
  fromTokenAddress: '',
  toTokenAddress: '',
  fromAmount: '2000',
};

const INITIAL_POLICY: PolicyState = {
  morphoOnly: true,
  redeemableOnly: true,
  minApy: '2',
  minTvlUsd: '10000',
  minOutputUsd: '0.01',
  minApySpread: '0.1',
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
  walletAddress,
  eligibleVaults,
  rejectedVaults,
  selectedVaultEvaluation,
  quoteData,
  selectedFromToken,
  selectedToToken,
}: ProposalBuildArgs): Record<string, unknown> {
  const selectedVault = selectedVaultEvaluation?.vault;
  const now = Math.floor(Date.now() / 1000);
  const start = now + DEMO_SNAPSHOT_START_DELAY_SEC;
  const routeSteps = 0;
  const fromSymbol = selectedFromToken?.symbol ?? 'FROM_TOKEN';
  const toSymbol = selectedToToken?.symbol ?? 'TO_TOKEN';
  const selectedVaultReceiver = walletAddress;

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
      selectedVault
        ? `Execution path: bridge into ${selectedVault.name} via LI.FI Composer and deposit shares to ${selectedVaultReceiver}`
        : 'Execution path: direct single-asset deployment flow',
      `Estimated toAmountUSD: ${quoteData?.estimate?.toAmountUSD ?? 'N/A'}`,
      '',
      'If approved, this policy package can be forwarded to treasury execution through Safe + LI.FI.',
    ].join('\n'),
    discussion: '',
    choices: ['For', 'Against', 'Abstain'],
    start,
    end: start + DEMO_SNAPSHOT_VOTING_WINDOW_SEC,
    snapshot: 'latest',
    metadata: {
      safeAddress: TREASURY_SAFE_ADDRESS,
      targetChainId: form.toChainId,
      policy: {
        asset: selectedToToken?.symbol || 'USDC',
        destinationChainId: form.toChainId,
        protocol: policy.morphoOnly ? 'morpho-v1' : 'open',
        redeemableOnly: policy.redeemableOnly,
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
            whyMatched: selectedVaultEvaluation?.reasons ?? [],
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
        routeId: null,
        routeSteps,
      },
      routeRequest: {
        fromChainId: form.fromChainId,
        toChainId: form.toChainId,
        fromTokenAddress: form.fromTokenAddress,
        toTokenAddress: selectedVault?.address ?? form.toTokenAddress,
        fromAmount: form.fromAmount,
        fromAddress: TREASURY_SAFE_ADDRESS,
        toAddress: walletAddress,
      },
      routeResponseSummary: {
        routeId: null,
        fromAmountUSD: quoteData?.estimate?.fromAmountUSD ?? null,
        toAmountUSD: quoteData?.estimate?.toAmountUSD ?? null,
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

function formatProposalUsd(value?: number) {
  if (value === undefined || Number.isNaN(value)) {
    return '--';
  }

  if (value === 0) {
    return '$0.0000';
  }

  if (value >= 100) {
    return formatCurrency(value);
  }

  return `$${value.toFixed(4)}`;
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

function isUsdcToken(token?: Token) {
  return token?.symbol?.toUpperCase() === 'USDC';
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

  const stable = underlyingSymbols.length > 0 && underlyingSymbols.every((symbol) => STABLECOIN_SYMBOLS.has(symbol));
  reasons.push(stable ? `USDC-compatible underlying matched (${underlyingSymbols.join(', ')})` : `Rejected: non-stablecoin underlying (${underlyingSymbols.join(', ') || 'unknown'})`);

  if (policy.morphoOnly) {
    reasons.push(protocolName === 'morpho-v1' ? 'Morpho allowlist matched (morpho-v1)' : `Rejected: protocol ${vault.protocol?.name || 'unknown'} is outside the Morpho execution scope`);
  } else {
    reasons.push(BLUE_CHIP_PROTOCOLS.has(protocolName) ? `Blue-chip protocol matched (${vault.protocol?.name || 'unknown'})` : `Rejected: protocol ${vault.protocol?.name || 'unknown'} not in treasury allowlist`);
  }

  const minApy = parseNumeric(policy.minApy) ?? 0;
  reasons.push(apy >= minApy ? `APY ${apy.toFixed(2)}% >= ${minApy.toFixed(2)}%` : `Rejected: APY ${apy.toFixed(2)}% < ${minApy.toFixed(2)}%`);

  const minTvl = parseNumeric(policy.minTvlUsd) ?? 0;
  reasons.push(tvl >= minTvl ? `TVL ${formatCurrency(tvl)} >= ${formatCurrency(minTvl)}` : `Rejected: TVL ${formatCurrency(tvl)} < ${formatCurrency(minTvl)}`);

  if (selectedSymbol) {
    reasons.push(underlyingSymbols.includes(selectedSymbol) ? `Underlying matches target asset (${selectedSymbol})` : `Rejected: underlying does not match target asset (${selectedSymbol})`);
  }

  if (policy.redeemableOnly) {
    reasons.push(vault.isRedeemable ? 'Redeemable vault matched' : 'Rejected: vault is not redeemable');
  }

  reasons.push(vault.isTransactional ? 'Composer-ready transactional vault' : 'Rejected: not transactional');

  return {vault, matched: !reasons.some((reason) => reason.startsWith('Rejected:')), reasons};
}

function buildPolicyBadges(policy: PolicyState) {
  const badges: string[] = [];
  badges.push('USDC only');
  badges.push('Arbitrum destination');
  if (policy.morphoOnly) badges.push('Morpho only');
  if (policy.redeemableOnly) badges.push('Redeemable only');
  badges.push(`Min APY ${parseNumeric(policy.minApy)?.toFixed(1) ?? '0.0'}%`);
  badges.push(`Min TVL ${formatCurrency(parseNumeric(policy.minTvlUsd))}`);
  badges.push(`Trigger spread ${parseNumeric(policy.minApySpread)?.toFixed(1) ?? '0.0'}%`);
  return badges;
}

export function StrategyPage() {
  const {address: connectedWalletAddress} = useWallet();
  const activeWalletAddress = connectedWalletAddress || DEFAULT_DEMO_ADDRESS;

  const chainsQuery = useLifiChains();
  const treasuryQuery = useTreasuryReport(TREASURY_SAFE_ADDRESS);
  const [form, setForm] = useState<StrategyFormState>(INITIAL_FORM);
  const [policy, setPolicy] = useState<PolicyState>(INITIAL_POLICY);
  const [proposalInput, setProposalInput] = useState<Record<string, unknown> | null>(null);
  const [proposalPayload, setProposalPayload] = useState<SnapshotProposalPayload | null>(null);
  const [proposalResult, setProposalResult] = useState<unknown>(null);
  const [proposalError, setProposalError] = useState<string>();
  const [isPreparingProposal, setIsPreparingProposal] = useState(false);
  const [isSubmittingProposal, setIsSubmittingProposal] = useState(false);
  const [hasScannedYield, setHasScannedYield] = useState(false);
  const [selectedVaultAddress, setSelectedVaultAddress] = useState<string>();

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
  const selectedVaultEvaluation = useMemo(
    () => eligibleVaults.find((entry) => entry.vault.address === selectedVaultAddress) ?? eligibleVaults[0],
    [eligibleVaults, selectedVaultAddress],
  );
  const selectedVault = selectedVaultEvaluation?.vault;

  useEffect(() => {
    if (eligibleVaults.length === 0) {
      setSelectedVaultAddress(undefined);
      return;
    }

    if (!selectedVaultAddress || !eligibleVaults.some((entry) => entry.vault.address === selectedVaultAddress)) {
      setSelectedVaultAddress(eligibleVaults[0].vault.address);
    }
  }, [eligibleVaults, selectedVaultAddress]);

  useEffect(() => {
    setProposalPayload(null);
    setProposalResult(null);
    if (hasScannedYield && selectedVaultAddress) {
      setProposalError('Vault selection changed. Refresh Best Yield to prepare a deposit route for the selected vault.');
    }
  }, [selectedVaultAddress]);

  const proposalCreateResult = isSnapshotCreateResult(proposalResult) ? proposalResult : null;
  const proposalId = proposalCreateResult?.proposal?.id;
  const proposalIpfs = proposalCreateResult?.proposal?.ipfs;
  const proposalSigner = proposalCreateResult?.signer;
  const snapshotProposalUrl = proposalId
    ? `${resolveSnapshotFrontendBase(proposalCreateResult?.hubUrl)}/#/${proposalPayload?.space}/proposal/${proposalId}`
    : null;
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
  const executionTargetTokenAddress = selectedVault?.address ?? form.toTokenAddress;
  const executionReceiverAddress = activeWalletAddress;

  const canSubmit =
    Boolean(form.fromChainId) &&
    Boolean(form.toChainId) &&
    Boolean(form.fromTokenAddress) &&
    Boolean(form.toTokenAddress) &&
    Boolean(form.fromAmount);

  useEffect(() => {
    setHasScannedYield(false);
  }, [
    form.fromChainId,
    form.toChainId,
    form.fromTokenAddress,
    form.toTokenAddress,
    form.fromAmount,
    policy.morphoOnly,
    policy.redeemableOnly,
    policy.minApy,
    policy.minTvlUsd,
    policy.minOutputUsd,
    policy.minApySpread,
  ]);

  const submitQuote = () => {
    if (!canSubmit) {
      return;
    }

    setHasScannedYield(true);
    setProposalPayload(null);
    setProposalResult(null);
    setProposalError(undefined);

    const payload: QuoteQuery = {
      fromChain: form.fromChainId,
      toChain: form.toChainId,
      fromToken: form.fromTokenAddress,
      toToken: executionTargetTokenAddress,
      fromAmount: form.fromAmount,
      fromAddress: TREASURY_SAFE_ADDRESS,
      toAddress: executionReceiverAddress,
      order: 'CHEAPEST',
      slippage: 0.005,
    };

    quoteMutation.mutate(payload);
  };

  const generateProposalPayload = async () => {
    try {
      if (!selectedVaultEvaluation) {
        setProposalError('Please scan yield options and select a vault first.');
        return;
      }
      const quotedVaultAddress = quoteMutation.data?.data.action?.toToken?.address?.toLowerCase();
      if (!quotedVaultAddress || quotedVaultAddress !== selectedVaultEvaluation.vault.address.toLowerCase()) {
        setProposalError('Refresh Best Yield to prepare a LI.FI Composer deposit route for the selected vault.');
        return;
      }
      setProposalError(undefined);
      setIsPreparingProposal(true);
      setProposalResult(null);

      const input = buildStrategyProposalInput({
        form,
        policy,
        walletAddress: activeWalletAddress,
        eligibleVaults,
        rejectedVaults,
        selectedVaultEvaluation,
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
        clearLastAutomationResult();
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
            requiredForVotes: 1,
          },
          safePayload: {
            to: quoteData.transactionRequest.to,
            data: quoteData.transactionRequest.data,
            value: isUsdcToken(selectedFromToken) ? '0' : normalizeSafeValue(quoteData.transactionRequest.value),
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

  if (chainsQuery.isPending || tokensQuery.isPending) {
    return <LoadingState title="Loading treasury policy manager" lines={6} />;
  }

  const fatalMetadataError = chainsQuery.error ?? tokensQuery.error;
  if (fatalMetadataError) {
    return (
      <ErrorState
        title="Unable to load strategy metadata"
        message={fatalMetadataError instanceof Error ? fatalMetadataError.message : 'Unknown LI.FI error'}
      />
    );
  }

  const treasuryReport = treasuryQuery.data?.data.report;
  const quoteData = quoteMutation.data?.data;
  const shouldShowScanResults = hasScannedYield && !quoteMutation.isPending;
  const currentYieldingApy = treasuryReport?.currentYieldingPosition?.apy ?? 0;
  const currentYieldingLabel = treasuryReport?.currentYieldingPosition
    ? `${treasuryReport.currentYieldingPosition.venueLabel} · ${treasuryReport.currentYieldingPosition.assetSymbol}`
    : undefined;
  const bestEligibleVault = selectedVault;
  const bestEligibleVaultApy = bestEligibleVault ? getVaultApy(bestEligibleVault) : 0;
  const minApySpread = parseNumeric(policy.minApySpread) ?? 0;
  const liveApySpread = bestEligibleVaultApy - currentYieldingApy;
  const hasBetterEligibleVault = Boolean(bestEligibleVault) && liveApySpread > 0;
  const automationReady =
    Boolean(treasuryReport?.currentYieldingPosition) &&
    Boolean(bestEligibleVault) &&
    liveApySpread >= minApySpread &&
    Boolean(quoteData?.transactionRequest?.to && quoteData?.transactionRequest?.data);
  const connections = connectionsQuery.data?.data.connections ?? [];
  const mutationError = quoteMutation.error;
  const metadataWarnings = [
    treasuryQuery.error
      ? {
          key: 'treasury',
          title: 'Treasury baseline unavailable',
          message: treasuryQuery.error instanceof Error ? treasuryQuery.error.message : 'Treasury report request failed.',
          actionLabel: treasuryQuery.isRefetching ? 'Retrying...' : 'Retry treasury report',
          onRetry: () => void treasuryQuery.refetch(),
          disabled: treasuryQuery.isRefetching,
        }
      : null,
    vaultsQuery.error
      ? {
          key: 'vaults',
          title: 'Earn vault catalog timed out',
          message: vaultsQuery.error instanceof Error ? vaultsQuery.error.message : 'Earn vault request failed.',
          actionLabel: vaultsQuery.isRefetching ? 'Retrying...' : 'Retry vaults',
          onRetry: () => void vaultsQuery.refetch(),
          disabled: vaultsQuery.isRefetching,
        }
      : null,
    connectionsQuery.error
      ? {
          key: 'connections',
          title: 'Lane availability lookup failed',
          message: connectionsQuery.error instanceof Error ? connectionsQuery.error.message : 'Connection lookup failed.',
          actionLabel: connectionsQuery.isRefetching ? 'Retrying...' : 'Retry lanes',
          onRetry: () => void connectionsQuery.refetch(),
          disabled: connectionsQuery.isRefetching,
        }
      : null,
  ].filter(Boolean) as Array<{
    key: string;
    title: string;
    message: string;
    actionLabel: string;
    onRetry: () => void;
    disabled: boolean;
  }>;
  const executionTimeline: ExecutionTimelineItem[] = [
    {
      id: 'policy',
      label: 'Step 1',
      title: 'Screen Arbitrum Morpho vaults for USDC',
      details: 'The demo limits candidates to USDC-compatible, Morpho-based, redeemable vaults that satisfy the minimum APY and TVL thresholds.',
    },
    {
      id: 'payload',
      label: 'Step 2',
      title: 'Generate a Snapshot payload from the selected vault',
      details: 'After a vault is selected, the app packages the policy context, selected venue, and LI.FI route summary into a proposal draft.',
    },
    {
      id: 'snapshot',
      label: 'Step 3',
      title: 'Collect Snapshot approval from treasury owners',
      details: 'Owners vote on the generated proposal. Once the approval rule is met, the proposal is treated as governance-approved.',
    },
    {
      id: 'approve',
      label: 'Step 4',
      title: 'Create a Safe proposal for the approved route',
      details: 'Governance approval hands the exact LI.FI route to Safe so owners can inspect and confirm the calldata before execution.',
    },
    {
      id: 'execute',
      label: 'Step 5',
      title: 'Execute the bridge and deposit into the selected vault',
      details: selectedVault
        ? `Execution sends treasury funds through LI.FI and ends in ${selectedVault.name}, minting vault shares to the configured receiver.`
        : 'Execution sends treasury funds through LI.FI and ends in the selected Morpho vault, minting vault shares to the configured receiver.',
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Yield Builder"
        title="DAO Yield Policy Manager"
        description="Compare the live treasury baseline against policy-qualified vaults, then prepare governance actions only when a meaningfully better vault appears."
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

        {metadataWarnings.length > 0 ? (
          <GlassPanel className="border border-amber-200/80 bg-amber-50/70 p-5 md:p-6">
            <div className="flex flex-col gap-4">
              <div>
                <p className="aurora-kicker text-amber-800">Live Data Warnings</p>
                <h2 className="mt-2 text-xl font-extrabold text-slate-900">Some live integrations are slow right now</h2>
                <p className="mt-2 max-w-3xl text-sm font-medium text-slate-600">
                  The Strategy page can keep working with partial data. Retry only the source that timed out instead of
                  dropping the whole workflow.
                </p>
              </div>
              <div className="grid gap-3">
                {metadataWarnings.map((warning) => (
                  <div key={warning.key} className="rounded-2xl border border-amber-200/80 bg-white/70 p-4">
                    <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                      <div>
                        <p className="text-sm font-bold text-slate-900">{warning.title}</p>
                        <p className="mt-1 text-sm font-medium text-slate-600">{warning.message}</p>
                      </div>
                      <button
                        type="button"
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-100 px-4 py-2 text-sm font-bold text-amber-900 transition-colors hover:bg-amber-200 disabled:cursor-not-allowed disabled:opacity-70"
                        onClick={warning.onRetry}
                        disabled={warning.disabled}
                      >
                        <RefreshCw size={14} className={warning.disabled ? 'animate-spin' : ''} />
                        {warning.actionLabel}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </GlassPanel>
        ) : null}
  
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
            <p className="mt-2 text-3xl font-extrabold text-secondary">{treasuryReport ? formatCurrency(treasuryReport.idleValueUsd) : '--'}</p>
            <p className="mt-2 text-sm font-medium text-secondary-dim">
              {treasuryReport ? 'Live idle capital available for redeployment' : 'Treasury baseline is temporarily unavailable.'}
            </p>
          </GlassPanel>
        <GlassPanel className="border-l-4 border-primary p-6 md:p-8">
          <p className="aurora-kicker">APY Spread Trigger</p>
          <p className="mt-2 text-3xl font-extrabold text-primary">{formatPercent(liveApySpread)}</p>
          <p className="mt-2 text-sm font-medium text-primary-dim">
            {automationReady ? 'Trigger met for a Safe proposal' : `Needs ${formatPercent(minApySpread)} spread over the live position`}
          </p>
        </GlassPanel>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.82fr)]">
        <GlassPanel className="space-y-6 p-6 md:p-8">
          <h2 className="text-2xl font-extrabold text-slate-900">Vault Screening Rules</h2>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-white/70 bg-white/45 p-4">
              <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Treasury Chain</p>
              <p className="mt-2 text-sm font-bold text-slate-900">Base ({form.fromChainId})</p>
              <p className="mt-1 text-xs font-medium text-on-surface-variant">Source treasury for this demo flow.</p>
            </div>

            <div className="rounded-2xl border border-white/70 bg-white/45 p-4">
              <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Asset</p>
              <p className="mt-2 text-sm font-bold text-slate-900">{selectedFromToken?.symbol ?? 'USDC'}</p>
              <p className="mt-1 text-xs font-medium text-on-surface-variant">Single-asset treasury deployment scope.</p>
            </div>

            <div className="rounded-2xl border border-white/70 bg-white/45 p-4">
              <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Destination Chain</p>
              <p className="mt-2 text-sm font-bold text-slate-900">Arbitrum ({form.toChainId})</p>
              <p className="mt-1 text-xs font-medium text-on-surface-variant">Target chain for vault discovery and deposit.</p>
            </div>

            <div className="rounded-2xl border border-white/70 bg-white/45 p-4">
              <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Protocol Allowlist</p>
              <p className="mt-2 text-sm font-bold text-slate-900">Morpho</p>
              <p className="mt-1 text-xs font-medium text-on-surface-variant">Execution scope is intentionally pinned to Morpho vaults.</p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <label className="block text-sm font-bold text-slate-900">
              Deploy Amount (raw)
              <input
                className="aurora-input mt-2"
                value={form.fromAmount}
                onChange={(event) => setForm((prev) => ({...prev, fromAmount: event.target.value.trim()}))}
              />
              <p className="mt-1 text-xs font-medium text-on-surface-variant">
                Uses token base units. For USDC, `1` = 0.000001 USDC, `100` = 0.0001 USDC, and `2000` = 0.002 USDC.
              </p>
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

            <div className={`rounded-2xl border px-4 py-3 text-left text-sm font-bold transition ${policy.redeemableOnly ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : 'border-slate-200 bg-white/60 text-slate-700'}`}>
              <p>Redeemable Only</p>
              <button
                type="button"
                onClick={() => setPolicy((prev) => ({...prev, redeemableOnly: !prev.redeemableOnly}))}
                className="mt-3 aurora-button-secondary px-3 py-1.5 text-xs"
              >
                {policy.redeemableOnly ? 'On' : 'Off'}
              </button>
            </div>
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
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-sm font-bold text-emerald-900">
                USDC-only asset filter
              </div>
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-sm font-bold text-emerald-900">
                Morpho execution scope
              </div>
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-sm font-bold text-emerald-900">
                Arbitrum vault destination
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white/35 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-extrabold uppercase tracking-[0.14em] text-on-surface-variant">Live Treasury Baseline</h3>
                <p className="mt-2 text-sm font-medium text-on-surface-variant">
                  {hasBetterEligibleVault
                    ? 'Compare the current deployed APY against the best policy-qualified vault before moving treasury capital.'
                    : 'The current deployed APY is still better than every policy-qualified vault, so no new move should be proposed right now.'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className="rounded-full bg-slate-900/6 px-3 py-1 text-xs font-bold text-slate-700">
                  Current {formatPercent(currentYieldingApy)}
                </span>
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${hasBetterEligibleVault ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'}`}>
                  Best eligible {formatPercent(bestEligibleVaultApy)}
                </span>
              </div>
            </div>
            <div className="mt-4 grid gap-3 lg:grid-cols-3">
              <div className="rounded-2xl bg-white/55 p-4">
                <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Current Position</p>
                <p className="mt-2 text-sm font-bold text-slate-900">{currentYieldingLabel ?? 'No live yielding baseline yet'}</p>
              </div>
              <div className="rounded-2xl bg-white/55 p-4">
                <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Best Qualified Vault</p>
                <p className="mt-2 text-sm font-bold text-slate-900">
                  {bestEligibleVault ? `${bestEligibleVault.name} · ${formatPercent(bestEligibleVaultApy)}` : 'No policy-qualified vault found'}
                </p>
                {bestEligibleVault ? (
                  <p className="mt-2 break-all text-xs font-semibold text-on-surface-variant">
                    {bestEligibleVault.address}
                  </p>
                ) : null}
              </div>
              <div className="rounded-2xl bg-white/55 p-4">
                <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Trigger Rule</p>
                <p className="mt-2 text-sm font-bold text-slate-900">
                  {automationReady
                    ? `candidate APY - current APY = ${formatPercent(liveApySpread)} >= ${formatPercent(minApySpread)}`
                    : hasBetterEligibleVault
                      ? `candidate APY - current APY = ${formatPercent(liveApySpread)}; needs ${formatPercent(minApySpread)}`
                    : 'No higher-yield policy-qualified vault is available'}
                </p>
              </div>
              <div className="rounded-2xl bg-white/55 p-4 lg:col-span-3">
                <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Vault Shares Receiver</p>
                <p className="mt-2 break-all text-sm font-bold text-slate-900">{executionReceiverAddress}</p>
                <p className="mt-1 text-xs font-medium text-on-surface-variant">
                  LI.FI Composer will route the assets into the selected vault and mint the resulting vault position to this address.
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
              {quoteMutation.isPending ? 'Scanning best yield...' : hasScannedYield ? 'Refresh Best Yield' : 'Find Best Yield'}
            </button>
          </div>

          {mutationError ? (
            <ErrorState
              title="Strategy request failed"
              message={mutationError instanceof Error ? mutationError.message : 'Unknown strategy error'}
            />
          ) : null}

          {quoteMutation.isPending ? (
            <div className="rounded-2xl border border-teal-200/80 bg-teal-50/70 p-4">
              <p className="text-sm font-bold text-slate-900">Scanning policy-fit yield options...</p>
              <p className="mt-2 text-sm font-medium text-slate-600">
                We&apos;re checking the current quote context and then comparing it against eligible vaults on the target chain.
              </p>
            </div>
          ) : null}

          {shouldShowScanResults ? (
            <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-4">
              <p className="text-sm font-black uppercase tracking-[0.14em] text-emerald-700">Scan Result</p>
              <p className="mt-2 text-lg font-extrabold text-slate-900">
                {bestEligibleVault ? `${bestEligibleVault.name} is currently selected for proposal at ${formatPercent(bestEligibleVaultApy)}.` : 'No policy-qualified vault matched the current rules.'}
              </p>
              <p className="mt-2 text-sm font-medium text-slate-600">
                {bestEligibleVault
                  ? hasBetterEligibleVault
                    ? `This beats the current treasury baseline by ${formatPercent(liveApySpread)}.`
                    : `This does not beat the current treasury baseline of ${formatPercent(currentYieldingApy)}.`
                  : 'Try relaxing one policy rule or switching the target chain or asset.'}
              </p>
              {bestEligibleVault ? (
                <p className="mt-2 break-all text-xs font-semibold text-slate-600">
                  Proposal target vault: {bestEligibleVault.address}
                </p>
              ) : null}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300/90 bg-white/35 p-4">
              <p className="text-sm font-bold text-slate-900">Run the yield scan to reveal the best candidate.</p>
              <p className="mt-2 text-sm font-medium text-slate-600">
                The vault list stays hidden until you click Find Best Yield, so the action has a clear before-and-after state.
              </p>
            </div>
          )}

          {shouldShowScanResults ? (
          <div className="grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
              <div className="space-y-3">
                <h3 className="text-sm font-extrabold uppercase tracking-[0.14em] text-on-surface-variant">Eligible Vaults</h3>
                {vaultsQuery.error ? (
                  <EmptyState
                    title="Vault catalog unavailable"
                    message="The live Earn catalog timed out. Retry the vault lookup above or continue with the rest of the workflow."
                  />
                ) : eligibleVaults.length === 0 ? (
                  <EmptyState title="No vaults matched" message="Relax one policy rule or switch target chain / asset to surface candidates." />
                ) : (
                  eligibleVaults.slice(0, 3).map(({vault, reasons}, index) => {
                    const isSelected = vault.address === selectedVaultAddress;
                    return (
                  <div
                    key={vault.address}
                    className={`rounded-2xl p-4 transition ${isSelected ? 'border border-emerald-300 bg-emerald-50/85 shadow-[0_18px_36px_-28px_rgba(5,150,105,0.55)]' : 'bg-white/45'}`}
                  >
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
                    <p className="mt-3 break-all text-[11px] font-semibold text-on-surface-variant">
                      Vault Address: {vault.address}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        className={isSelected ? 'aurora-button-primary px-4 py-2 text-sm' : 'aurora-button-secondary px-4 py-2 text-sm'}
                        onClick={() => setSelectedVaultAddress(vault.address)}
                      >
                        {isSelected ? 'Selected For Proposal' : 'Use This Vault'}
                      </button>
                      {isSelected ? (
                        <span className="rounded-full bg-emerald-100 px-3 py-1 text-[11px] font-bold text-emerald-800">
                          Proposal target
                        </span>
                      ) : null}
                    </div>
                    <ul className="mt-3 space-y-1 text-xs font-medium text-on-surface-variant">
                      {reasons.slice(0, 3).map((reason) => (
                        <li key={reason}>• {reason}</li>
                      ))}
                    </ul>
                  </div>
                )})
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
          ) : null}

          <div className="space-y-3 rounded-2xl bg-white/35 p-4">
            <h3 className="text-sm font-extrabold uppercase tracking-[0.14em] text-on-surface-variant">Automation Trigger</h3>
            <p className="text-sm font-medium text-on-surface-variant">
              A Safe action should only appear when best eligible APY minus current APY is greater than or equal to the trigger spread.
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
            <div className="flex flex-wrap items-center gap-3">
              <span className={`rounded-full px-3 py-1 text-xs font-bold ${automationReady ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'}`}>
                {automationReady ? 'Trigger met' : 'Trigger not met'}
              </span>
              <p className="text-xs font-medium text-on-surface-variant">
                {automationReady
                  ? 'A higher-yield policy-fit opportunity exists.'
                  : 'Create Pending Safe Proposal is hidden until the treasury baseline is beaten by a meaningful spread.'}
              </p>
            </div>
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
                      Governance payload now includes treasury policy, matched vaults, and the single-asset execution context.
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
                    <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Execution Path</p>
                    <p className="mt-2 text-sm font-semibold text-slate-900">
                      Direct single-asset flow · {routeResponseSummary?.toAmountUSD ? formatProposalUsd(parseNumeric(routeResponseSummary.toAmountUSD)) : 'No quote yet'}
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

        <GlassPanel className="space-y-6 p-6 md:sticky md:top-24 md:p-8">
          <div className="rounded-2xl border border-white/70 bg-white/45 p-4">
            <p className="aurora-kicker">Decision Summary</p>
            <div className="mt-4 grid gap-3">
              <div className="rounded-2xl bg-white/65 p-4">
                <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Current vs Best Eligible</p>
                <p className="mt-2 text-sm font-bold text-slate-900">
                  {formatPercent(currentYieldingApy)} vs {formatPercent(bestEligibleVaultApy)}
                </p>
              </div>
              <div className="rounded-2xl bg-white/65 p-4">
                <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Recommendation</p>
                <p className="mt-2 text-sm font-bold text-slate-900">
                  {hasBetterEligibleVault ? 'Best eligible vault beats the current baseline.' : 'Stay on the current treasury position for now.'}
                </p>
              </div>
              <div className="rounded-2xl bg-white/65 p-4">
                <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Safe Proposal Button</p>
                <p className="mt-2 text-sm font-bold text-slate-900">
                  {automationReady ? 'Still hidden in this demo to avoid a misleading action.' : 'Hidden until a real higher-yield trigger appears.'}
                </p>
              </div>
            </div>
          </div>
          <h2 className="text-2xl font-extrabold text-slate-900">How This Demo Executes</h2>
          <p className="text-sm font-medium text-on-surface-variant">
            This is a static flow explainer for the demo. Live status is shown in the strategy, governance, and Safe queue panels instead of here.
          </p>
          <div className="space-y-4">
            {executionTimeline.map((item, index) => (
              <div
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-white/55 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">{item.label}</p>
                    <p className="mt-1 text-sm font-bold text-slate-900">{index + 1}. {item.title}</p>
                  </div>
                  <span className="rounded-full bg-slate-200 px-3 py-1 text-[11px] font-black uppercase tracking-[0.14em] text-slate-700">
                    static
                  </span>
                </div>
                <p className="mt-2 text-xs font-medium text-on-surface-variant">{item.details}</p>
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
                  : connectionsQuery.error
                    ? 'Lane check timed out. You can still continue and retry this lookup later.'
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





