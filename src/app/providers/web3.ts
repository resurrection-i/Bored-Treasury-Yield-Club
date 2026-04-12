import {createConfig, http} from 'wagmi';
import {arbitrum, base, bsc, mainnet, optimism, polygon} from 'wagmi/chains';
import {injected} from 'wagmi/connectors';

export const supportedChains = [mainnet, arbitrum, optimism, base, polygon, bsc] as const;

export const wagmiConfig = createConfig({
  chains: supportedChains,
  connectors: [injected()],
  transports: {
    [mainnet.id]: http(),
    [arbitrum.id]: http(),
    [optimism.id]: http(),
    [base.id]: http(),
    [polygon.id]: http(),
    [bsc.id]: http(),
  },
});
