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
