import { createConfig, http } from 'wagmi';
import { base } from 'wagmi/chains';
import { injected } from 'wagmi/connectors';

const baseRpcUrl = (import.meta.env.VITE_BASE_RPC_URL as string | undefined)?.trim() || 'https://base-mainnet.g.alchemy.com/v2/EXswFH5_j9farfwT0tI93';

export const supportedChains = [base] as const;

export const wagmiConfig = createConfig({
  chains: supportedChains,
  connectors: [injected()],
  transports: {
    [base.id]: http(baseRpcUrl),
  },
});
