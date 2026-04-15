export interface LifiRateMeta {
  limit?: number;
  remaining?: number;
  resetSec?: number;
}

export interface LifiApiResponse<T> {
  data: T;
  rate: LifiRateMeta;
}

export interface Chain {
  id: number;
  key?: string;
  name: string;
  coin?: string;
  logoURI?: string;
  faucetUrls?: string[];
}

export interface ChainsResponse {
  chains: Chain[];
}

export interface Token {
  address: string;
  chainId: number;
  symbol: string;
  decimals: number;
  name: string;
  coinKey?: string;
  logoURI?: string;
  priceUSD?: string;
  tags?: string[];
}

export interface TokensResponse {
  tokens: Record<string, Token[]>;
}

export interface ToolDefinition {
  key: string;
  name: string;
  logoURI?: string;
  supportedChains?: Array<string | {fromChainId?: string | number; toChainId?: string | number}>;
}

export interface ToolsResponse {
  exchanges: ToolDefinition[];
  bridges: ToolDefinition[];
}

export interface ConnectionsQuery {
  fromChain?: string | number;
  toChain?: string | number;
  fromToken?: string;
  toToken?: string;
  bridge?: string;
  exchange?: string;
  allowSwitchChain?: boolean;
  allowDestinationCall?: boolean;
}

export interface Connection {
  fromChainId?: number;
  toChainId?: number;
  fromTokenAddress?: string;
  toTokenAddress?: string;
  bridge?: string;
  exchange?: string;
  estimatedGasFee?: string;
  lifiFee?: string;
}

export interface ConnectionsResponse {
  connections: Connection[];
}

export interface QuoteQuery {
  fromChain: string | number;
  toChain: string | number;
  fromToken: string;
  toToken: string;
  fromAmount: string;
  fromAddress: string;
  toAddress?: string;
  order?: 'FASTEST' | 'CHEAPEST';
  slippage?: number;
}

export interface ContractCallInstruction {
  fromAmount: string;
  fromTokenAddress: string;
  toContractAddress: string;
  toContractCallData: string;
  toContractGasLimit: string;
  toApprovalAddress?: string;
  contractOutputsToken?: string;
}

export interface ContractCallsQuoteRequest extends QuoteQuery {
  toAmount: string;
  contractCalls: ContractCallInstruction[];
  toFallbackAddress?: string;
  allowDestinationCall?: boolean;
}

export interface FeeCost {
  name?: string;
  description?: string;
  percentage?: string;
  amount?: string;
  amountUSD?: string;
  included?: boolean;
  token?: Token;
}

export interface QuoteEstimate {
  fromAmount?: string;
  toAmount?: string;
  toAmountMin?: string;
  toAmountUSD?: string;
  fromAmountUSD?: string;
  gasCosts?: FeeCost[];
  feeCosts?: FeeCost[];
  executionDuration?: number;
}

export interface RouteStep {
  id?: string;
  type?: string;
  tool?: string;
  toolDetails?: {
    key?: string;
    name?: string;
    logoURI?: string;
  };
  action?: {
    fromChainId?: number;
    toChainId?: number;
    fromAmount?: string;
    slippage?: number;
    fromToken?: Token;
    toToken?: Token;
  };
  estimate?: QuoteEstimate;
}

export interface QuoteResponse extends RouteStep {
  includedSteps?: RouteStep[];
  id?: string;
  transactionRequest?: {
    to: string;
    data: string;
    value: string;
  };
}

export interface RoutesRequest {
  fromChainId: string | number;
  toChainId: string | number;
  fromTokenAddress: string;
  toTokenAddress: string;
  fromAmount: string;
  fromAddress: string;
  toAddress: string;
}

export interface RouteItem {
  id?: string;
  steps?: RouteStep[];
  fromAmountUSD?: string;
  toAmountUSD?: string;
}

export interface RoutesResponse {
  routes: RouteItem[];
}


export interface EarnVaultProtocol {
  name?: string;
  url?: string;
}

export interface EarnVaultAnalytics {
  apy?: {
    total?: number | null;
  };
  tvl?: {
    usd?: string | number | null;
  };
}

export interface EarnVault {
  address: string;
  chainId: number;
  network?: string;
  slug?: string;
  name: string;
  protocol: EarnVaultProtocol;
  underlyingTokens: Token[];
  analytics?: EarnVaultAnalytics;
  tags?: string[];
  isTransactional?: boolean;
  isRedeemable?: boolean;
}

export interface EarnVaultsResponse {
  data: EarnVault[];
  total?: number;
  nextCursor?: string | null;
}

export interface EarnVaultsQuery {
  chainId: string | number;
  limit?: string | number;
}

export interface StatusQuery {
  txHash: string;
  bridge?: string;
  fromChain?: string | number;
  toChain?: string | number;
}

export interface TransactionInfo {
  txHash?: string;
  txLink?: string;
  chainId?: number;
  amount?: string;
  amountUSD?: string;
  token?: Token;
  gasAmountUSD?: string;
  timestamp?: number;
}

export interface StatusResponse {
  transactionId?: string;
  sending?: TransactionInfo;
  receiving?: TransactionInfo;
  feeCosts?: FeeCost[];
  status: 'NOT_FOUND' | 'INVALID' | 'PENDING' | 'DONE' | 'FAILED';
  substatus?: string;
  tool?: string;
  fromAddress?: string;
  toAddress?: string;
  lifiExplorerLink?: string;
}

export interface TreasuryPosition {
  kind: 'idle' | 'yielding';
  chainId: number;
  chainName: string;
  asset: {
    address: string;
    symbol: string;
    name: string;
    decimals: number;
  };
  amount: number;
  valueUsd: number;
  priceUsd?: number;
  venueLabel: string;
  protocolName?: string;
  apy?: number;
  projectedAnnualYieldUsd?: number;
}

export interface TreasuryCurrentYieldingPosition {
  protocolName: string;
  chainId: number;
  chainName: string;
  assetSymbol: string;
  assetAddress: string;
  apy: number;
  valueUsd: number;
  venueLabel: string;
}

export interface TreasuryChainDistribution {
  chainId: number;
  chainName: string;
  valueUsd: number;
  idleValueUsd: number;
  yieldingValueUsd: number;
}

export interface TreasuryReport {
  address: string;
  updatedAt: string;
  totalValueUsd: number;
  idleValueUsd: number;
  yieldingValueUsd: number;
  idleShare: number;
  yieldingShare: number;
  projectedAnnualYieldUsd: number;
  currentYieldingPosition: TreasuryCurrentYieldingPosition | null;
  positions: {
    idle: TreasuryPosition[];
    yielding: TreasuryPosition[];
  };
  chainDistribution: TreasuryChainDistribution[];
}

export interface TreasuryReportResponse {
  ok: boolean;
  report: TreasuryReport;
}

export interface SafePayload {
  to: string;
  data: string;
  value: string;
}

export interface AutomationTrigger {
  threshold: number;
  currentApy: number;
  targetApy: number;
  spread: number;
  currentLabel?: string;
  targetLabel?: string;
}

export interface TreasuryAutomationProposalRequest {
  safePayload: SafePayload;
  trigger: AutomationTrigger;
}

export interface TreasuryAutomationProposalResponse {
  ok: boolean;
  proposal: {
    safeAddress: string;
    safeTxHash: string;
    transactionData: unknown;
  };
  trigger: AutomationTrigger | null;
  createdAt: string;
}

export interface SafeMultisigProposalStatus {
  safeTxHash: string;
  safeAddress: string;
  nonce?: number;
  confirmationsSubmitted?: number;
  confirmationsRequired?: number;
  executed?: boolean;
  trusted?: boolean;
  proposer?: string;
  submissionDate?: string;
}

export interface SafeMultisigProposalStatusResponse {
  ok: boolean;
  proposal: SafeMultisigProposalStatus;
}
