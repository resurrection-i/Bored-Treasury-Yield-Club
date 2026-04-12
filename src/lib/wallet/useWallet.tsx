import {createContext, useContext, useMemo, type ReactNode} from 'react';
import {formatUnits} from 'viem';
import {useAccount, useBalance, useChainId, useConnect, useDisconnect} from 'wagmi';
import {supportedChains} from '@/app/providers/web3';

type WalletContextValue = {
  address?: string;
  chainId?: number;
  chainName?: string;
  nativeBalance?: string;
  isConnected: boolean;
  isConnecting: boolean;
  isDisconnecting: boolean;
  isWalletAvailable: boolean;
  error?: string;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  refresh: () => Promise<void>;
};

const WalletContext = createContext<WalletContextValue | undefined>(undefined);

function resolveChainName(chainId?: number) {
  if (!chainId) {
    return undefined;
  }

  const chain = supportedChains.find((item) => item.id === chainId);
  return chain?.name ?? `Chain ${chainId}`;
}

export function WalletProvider({children}: {children: ReactNode}) {
  const {address, isConnected} = useAccount();
  const chainId = useChainId();

  const {connectAsync, connectors, isPending: isConnecting, error: connectError} = useConnect();
  const {disconnectAsync, isPending: isDisconnecting, error: disconnectError} = useDisconnect();

  const {
    data: balanceData,
    refetch: refetchBalance,
    isFetching: isRefreshingBalance,
  } = useBalance({
    address,
    query: {enabled: Boolean(address)},
  });

  const preferredConnector = useMemo(
    () =>
      connectors.find((connector) => connector.id.includes('injected')) ??
      connectors.find((connector) => connector.id.includes('meta')) ??
      connectors.find((connector) => connector.id.includes('okx')) ??
      connectors[0],
    [connectors],
  );

  const value = useMemo<WalletContextValue>(() => {
    const error = connectError?.message ?? disconnectError?.message;
    const nativeBalance =
      balanceData?.value !== undefined ? formatUnits(balanceData.value, balanceData.decimals) : undefined;

    return {
      address,
      chainId,
      chainName: resolveChainName(chainId),
      nativeBalance,
      isConnected,
      isConnecting,
      isDisconnecting: isDisconnecting || isRefreshingBalance,
      isWalletAvailable: connectors.length > 0,
      error,
      connect: async () => {
        if (!preferredConnector) {
          throw new Error('No wallet connector is available in this browser.');
        }

        await connectAsync({connector: preferredConnector});
      },
      disconnect: async () => {
        await disconnectAsync();
      },
      refresh: async () => {
        await refetchBalance();
      },
    };
  }, [
    address,
    chainId,
    isConnected,
    isConnecting,
    isDisconnecting,
    isRefreshingBalance,
    connectors.length,
    connectError?.message,
    disconnectError?.message,
    balanceData?.value,
    balanceData?.decimals,
    preferredConnector,
    connectAsync,
    disconnectAsync,
    refetchBalance,
  ]);

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet() {
  const context = useContext(WalletContext);
  if (!context) {
    throw new Error('useWallet must be used within WalletProvider.');
  }

  return context;
}
