import 'dotenv/config'
import * as SafeProtocolKit from '@safe-global/protocol-kit'
import { initApiKit } from '../clients/safe.js'

const Safe = (SafeProtocolKit as unknown as {
  default?: {
    init: (config: {
      provider: string
      signer: string
      safeAddress: string
    }) => Promise<unknown>
  }
  init?: (config: {
    provider: string
    signer: string
    safeAddress: string
  }) => Promise<unknown>
}).default ?? (SafeProtocolKit as unknown as {
  init: (config: {
    provider: string
    signer: string
    safeAddress: string
  }) => Promise<unknown>
})

async function main() {
  const safeTxHash = process.argv[2]

  if (!safeTxHash) {
    throw new Error('Usage: npm run safe:execute -- <safeTxHash>')
  }

  const apiKit = initApiKit() as unknown as {
    getTransaction: (hash: string) => Promise<unknown>
  }
  const queuedTransaction = await apiKit.getTransaction(safeTxHash) as {
    to: string
    value: string
    data: string
    operation: number
    safeTxGas: string
    baseGas: string
    gasPrice: string
    gasToken: string
    refundReceiver: string
    nonce: string
  }

  const primarySigner = await Safe.init({
    provider: process.env.RPC_URL!,
    signer: process.env.SAFE_OWNER_PRIVATE_KEY!,
    safeAddress: process.env.SAFE_ADDRESS!
  }) as {
    createTransaction: (args: {
      transactions: Array<{ to: string; value: string; data: string; operation: number }>
      options: {
        safeTxGas: string
        baseGas: string
        gasPrice: string
        gasToken: string
        refundReceiver: string
        nonce: number
      }
    }) => Promise<{
      addSignature: (signature: unknown) => void
    }>
    getTransactionHash: (safeTransaction: unknown) => Promise<string>
    signTransaction: (safeTransaction: unknown) => Promise<{
      addSignature: (signature: unknown) => void
      signatures: Map<string, unknown>
      data: unknown
    }>
    isValidTransaction: (safeTransaction: unknown) => Promise<boolean>
    executeTransaction: (safeTransaction: unknown) => Promise<{
      hash?: string
      transactionResponse?: {
        hash: string
        wait: () => Promise<unknown>
      }
    }>
  }

  const safeTransaction = await primarySigner.createTransaction({
    transactions: [
      {
        to: queuedTransaction.to,
        value: queuedTransaction.value,
        data: queuedTransaction.data,
        operation: queuedTransaction.operation
      }
    ],
    options: {
      safeTxGas: queuedTransaction.safeTxGas,
      baseGas: queuedTransaction.baseGas,
      gasPrice: queuedTransaction.gasPrice,
      gasToken: queuedTransaction.gasToken,
      refundReceiver: queuedTransaction.refundReceiver,
      nonce: Number(queuedTransaction.nonce)
    }
  })

  const rebuiltHash = await primarySigner.getTransactionHash(safeTransaction)

  if (rebuiltHash.toLowerCase() !== safeTxHash.toLowerCase()) {
    throw new Error(`Rebuilt safeTxHash mismatch: ${rebuiltHash}`)
  }

  let signedTransaction = await primarySigner.signTransaction(safeTransaction)

  const secondOwnerPrivateKey = process.env.SECOND_OWNER_PRIVATE_KEY

  if (secondOwnerPrivateKey) {
    const secondSigner = await Safe.init({
      provider: process.env.RPC_URL!,
      signer: secondOwnerPrivateKey,
      safeAddress: process.env.SAFE_ADDRESS!
    }) as {
      signTransaction: (safeTransaction: unknown) => Promise<{
        addSignature: (signature: unknown) => void
        signatures: Map<string, unknown>
        data: unknown
      }>
    }
    signedTransaction = await secondSigner.signTransaction(signedTransaction)
  }

  const isValid = await primarySigner.isValidTransaction(signedTransaction)
  if (!isValid) {
    throw new Error(`Safe transaction ${safeTxHash} is still not valid for execution`)
  }

  const result = await primarySigner.executeTransaction(signedTransaction)

  const txHash = result.hash ?? result.transactionResponse?.hash ?? null

  console.log(JSON.stringify({
    safeTxHash,
    executionTxHash: txHash
  }, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
