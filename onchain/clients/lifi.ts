import { config } from '../config.js'
import type { LifiQuoteResponse, SafeExecutionPayload } from '../types.js'

const LIFI_BASE_URL = 'https://li.quest/v1/quote'

export async function fetchLifiQuote(): Promise<LifiQuoteResponse> {
  const params = new URLSearchParams({
    fromChain: String(config.lifiFromChain),
    toChain: String(config.lifiToChain),
    fromToken: config.lifiFromToken,
    toToken: config.lifiToToken,
    fromAmount: config.lifiFromAmount,
    fromAddress: config.lifiFromAddress,
    toAddress: config.lifiToAddress
  })

  if (config.lifiSlippage !== undefined) {
    params.set('slippage', String(config.lifiSlippage))
  }

  if (config.lifiPreset) {
    params.set('preset', config.lifiPreset)
  }

  const headers: Record<string, string> = {}

  if (config.lifiApiKey) {
    headers['x-lifi-api-key'] = config.lifiApiKey
  }

  const response = await fetch(`${LIFI_BASE_URL}?${params.toString()}`, {
    method: 'GET',
    headers
  })

  if (!response.ok) {
    const message = await response.text()
    throw new Error(`LI.FI quote failed: ${response.status} ${message}`)
  }

  const quote = (await response.json()) as LifiQuoteResponse

  if (!quote.transactionRequest) {
    throw new Error('LI.FI quote did not include transactionRequest')
  }

  return quote
}

export function extractSafePayload(quote: LifiQuoteResponse): SafeExecutionPayload {
  const transactionRequest = quote.transactionRequest

  if (!transactionRequest?.to || !transactionRequest.data || transactionRequest.value === undefined) {
    throw new Error('LI.FI transactionRequest is missing to/data/value')
  }

  return {
    to: transactionRequest.to,
    value: normalizeValue(transactionRequest.value),
    data: transactionRequest.data
  }
}

function normalizeValue(value: string): string {
  if (value.startsWith('0x') || value.startsWith('0X')) {
    return BigInt(value).toString(10)
  }

  return value
}
