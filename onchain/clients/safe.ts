import * as SafeProtocolKit from '@safe-global/protocol-kit'
import * as SafeApiKitModule from '@safe-global/api-kit'
import { OperationType, type MetaTransactionData } from '@safe-global/types-kit'
import { config } from '../config.js'
import type { SafeExecutionPayload } from '../types.js'

type SafeTransactionOptionalProps = {
  safeTxGas?: string
  baseGas?: string
  gasPrice?: string
  gasToken?: string
  refundReceiver?: string
  nonce?: number
}

type ProtocolKitInstance = {
  createTransaction: (args: {
    transactions: MetaTransactionData[]
    options?: SafeTransactionOptionalProps
  }) => Promise<{ data: unknown }>
  getTransactionHash: (safeTransaction: { data: unknown }) => Promise<string>
  signHash: (hash: string) => Promise<unknown>
}

type SafeApiClient = {
  proposeTransaction: (args: {
    safeAddress: string
    safeTransactionData: unknown
    safeTxHash: string
    senderAddress: string
    senderSignature: string
  }) => Promise<void>
}

const Safe = (SafeProtocolKit as unknown as { default?: { init: (config: { provider: string; signer: string; safeAddress: string }) => Promise<ProtocolKitInstance> } }).default
  ?? (SafeProtocolKit as unknown as { init: (config: { provider: string; signer: string; safeAddress: string }) => Promise<ProtocolKitInstance> })

const buildSignatureBytes = (
  SafeProtocolKit as unknown as { buildSignatureBytes: (signatures: unknown[]) => string }
).buildSignatureBytes

const SafeApiKit = (
  SafeApiKitModule as unknown as { default?: new (config: { chainId: bigint; txServiceUrl?: string; apiKey?: string }) => SafeApiClient }
).default
  ?? (SafeApiKitModule as unknown as new (config: { chainId: bigint; txServiceUrl?: string; apiKey?: string }) => SafeApiClient)

export async function initProtocolKit() {
  return Safe.init({
    provider: config.rpcUrl,
    signer: config.safeOwnerPrivateKey,
    safeAddress: config.safeAddress
  })
}

export function initApiKit() {
  if (!config.safeTxServiceUrl && !config.safeApiKey) {
    throw new Error('Set SAFE_API_KEY or SAFE_TX_SERVICE_URL before proposing transactions')
  }

  return new SafeApiKit({
    chainId: config.safeChainId,
    txServiceUrl: config.safeTxServiceUrl,
    apiKey: config.safeTxServiceUrl ? undefined : config.safeApiKey
  })
}

export async function createSafeTransaction(
  payload: SafeExecutionPayload,
  options?: SafeTransactionOptionalProps
) {
  const protocolKit = await initProtocolKit()
  const transactions: MetaTransactionData[] = [
    {
      to: payload.to,
      value: payload.value,
      data: payload.data,
      operation: OperationType.Call
    }
  ]

  const safeTransaction = await protocolKit.createTransaction({
    transactions,
    options
  })

  return {
    protocolKit,
    safeTransaction
  }
}

export async function proposeSafeTransaction(payload: SafeExecutionPayload) {
  const apiKit = initApiKit()
  const { protocolKit, safeTransaction } = await createSafeTransaction(payload)
  const safeTxHash = await protocolKit.getTransactionHash(safeTransaction)
  const signature = await protocolKit.signHash(safeTxHash)
  try {
    await apiKit.proposeTransaction({
      safeAddress: config.safeAddress,
      safeTransactionData: safeTransaction.data,
      safeTxHash,
      senderAddress: config.safeOwnerAddress,
      senderSignature: buildSignatureBytes([signature])
    })
  } catch (error) {
    const details = error instanceof Error ? error.message : String(error)
    throw new Error(`Safe proposal failed: ${details}`)
  }

  return {
    safeTxHash,
    transactionData: safeTransaction.data
  }
}
