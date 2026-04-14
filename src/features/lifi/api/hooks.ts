import {useMutation, useQuery} from '@tanstack/react-query';
import {getStatusRefetchInterval} from '@/lib/polling/status';
import {lifiApi} from '@/services/lifi/client';
import type {
  ConnectionsQuery,
  EarnVaultsQuery,
  QuoteQuery,
  RoutesRequest,
  StatusQuery,
  TreasuryAutomationProposalRequest,
} from '@/features/lifi/model/types';

export function useLifiChains() {
  return useQuery({
    queryKey: ['lifi', 'chains'],
    queryFn: () => lifiApi.getChains(),
    staleTime: 5 * 60_000,
  });
}

export function useLifiTools(chains?: Array<number | string>) {
  return useQuery({
    queryKey: ['lifi', 'tools', chains?.join(',') ?? 'all'],
    queryFn: () => lifiApi.getTools(chains),
    staleTime: 5 * 60_000,
  });
}

export function useLifiTokens(chains: Array<number | string>, enabled = true) {
  return useQuery({
    queryKey: ['lifi', 'tokens', chains.join(',')],
    queryFn: () => lifiApi.getTokens(chains),
    enabled: enabled && chains.length > 0,
    staleTime: 5 * 60_000,
  });
}

export function useLifiConnections(query: ConnectionsQuery, enabled = true) {
  return useQuery({
    queryKey: ['lifi', 'connections', JSON.stringify(query)],
    queryFn: () => lifiApi.getConnections(query),
    enabled,
    staleTime: 2 * 60_000,
  });
}

export function useEarnVaults(query: EarnVaultsQuery, enabled = true) {
  return useQuery({
    queryKey: ['lifi', 'earn-vaults', JSON.stringify(query)],
    queryFn: () => lifiApi.getEarnVaults(query),
    enabled: enabled && Boolean(query.chainId),
    staleTime: 2 * 60_000,
  });
}

export function useQuoteMutation() {
  return useMutation({
    mutationFn: (query: QuoteQuery) => lifiApi.getQuote(query),
  });
}

export function useRoutesMutation() {
  return useMutation({
    mutationFn: (payload: RoutesRequest) => lifiApi.getRoutes(payload),
  });
}

export function useLifiStatus(query: StatusQuery, enabled = true) {
  return useQuery({
    queryKey: ['lifi', 'status', JSON.stringify(query)],
    queryFn: () => lifiApi.getStatus(query),
    enabled: enabled && Boolean(query.txHash),
    refetchInterval: ({state}) => getStatusRefetchInterval(state.data?.data.status),
  });
}

export function useTreasuryReport(address?: string, enabled = true) {
  return useQuery({
    queryKey: ['treasury', 'report', address ?? 'default'],
    queryFn: () => lifiApi.getTreasuryReport(address),
    enabled,
    staleTime: 60_000,
    refetchInterval: 60_000,
  });
}

export function useCreateTreasuryAutomationProposal() {
  return useMutation({
    mutationFn: (payload: TreasuryAutomationProposalRequest) => lifiApi.createTreasuryAutomationProposal(payload),
  });
}
