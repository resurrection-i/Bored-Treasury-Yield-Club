import 'dotenv/config'
import { z } from 'zod'

const envSchema = z.object({
  RPC_URL: z.string().url(),
  SAFE_ADDRESS: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  SAFE_OWNER_PRIVATE_KEY: z.string().regex(/^0x[a-fA-F0-9]{64}$/),
  SAFE_OWNER_ADDRESS: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  SAFE_TX_SERVICE_URL: z.string().url().optional().or(z.literal('')),
  SAFE_API_KEY: z.string().optional(),
  SAFE_CHAIN_ID: z.coerce.bigint(),
  LIFI_API_KEY: z.string().optional(),
  LIFI_FROM_CHAIN: z.coerce.number().int().positive(),
  LIFI_TO_CHAIN: z.coerce.number().int().positive(),
  LIFI_FROM_TOKEN: z.string().min(1),
  LIFI_TO_TOKEN: z.string().min(1),
  LIFI_FROM_AMOUNT: z.string().min(1),
  LIFI_FROM_ADDRESS: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  LIFI_TO_ADDRESS: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  LIFI_SLIPPAGE: z.coerce.number().positive().optional(),
  LIFI_PRESET: z.string().optional()
})

const parsed = envSchema.parse(process.env)

export const config = {
  rpcUrl: parsed.RPC_URL,
  safeAddress: parsed.SAFE_ADDRESS,
  safeOwnerPrivateKey: parsed.SAFE_OWNER_PRIVATE_KEY,
  safeOwnerAddress: parsed.SAFE_OWNER_ADDRESS,
  safeTxServiceUrl: parsed.SAFE_TX_SERVICE_URL || undefined,
  safeApiKey: parsed.SAFE_API_KEY,
  safeChainId: parsed.SAFE_CHAIN_ID,
  lifiApiKey: parsed.LIFI_API_KEY,
  lifiFromChain: parsed.LIFI_FROM_CHAIN,
  lifiToChain: parsed.LIFI_TO_CHAIN,
  lifiFromToken: parsed.LIFI_FROM_TOKEN,
  lifiToToken: parsed.LIFI_TO_TOKEN,
  lifiFromAmount: parsed.LIFI_FROM_AMOUNT,
  lifiFromAddress: parsed.LIFI_FROM_ADDRESS,
  lifiToAddress: parsed.LIFI_TO_ADDRESS,
  lifiSlippage: parsed.LIFI_SLIPPAGE,
  lifiPreset: parsed.LIFI_PRESET
}
