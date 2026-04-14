export type LifiTransactionRequest = {
  from: string
  to: string
  chainId: number
  data: string
  value: string
  gasLimit?: string
  gasPrice?: string
}

export type LifiQuoteResponse = {
  id: string
  tool: string
  estimate: {
    fromAmount: string
    toAmount: string
    toAmountMin: string
    approvalAddress?: string
  }
  transactionRequest?: LifiTransactionRequest
}

export type SafeExecutionPayload = {
  to: string
  value: string
  data: string
}
