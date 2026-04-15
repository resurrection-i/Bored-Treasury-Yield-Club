import {API_BASE_URL, EARN_BASE_URL, LIFI_BASE_URL, LIFI_REQUEST_TIMEOUT_MS} from './config';
import type {
  ChainsResponse,
  ConnectionsQuery,
  ConnectionsResponse,
  ContractCallsQuoteRequest,
  LifiApiResponse,
  LifiRateMeta,
  QuoteQuery,
  QuoteResponse,
  RoutesRequest,
  RoutesResponse,
  StatusQuery,
  StatusResponse,
  TreasuryAutomationProposalRequest,
  TreasuryAutomationProposalResponse,
  TreasuryReportResponse,
  SafeMultisigProposalStatusResponse,
  ToolsResponse,
  TokensResponse,
  EarnVaultsQuery,
  EarnVaultsResponse,
} from '@/features/lifi/model/types';

export class LifiError extends Error {
  status: number;
  code?: string;
  retriable: boolean;
  rate?: LifiRateMeta;
  details?: unknown;

  constructor(message: string, status = 0, options?: {code?: string; retriable?: boolean; rate?: LifiRateMeta; details?: unknown}) {
    super(message);
    this.name = 'LifiError';
    this.status = status;
    this.code = options?.code;
    this.retriable = options?.retriable ?? (status >= 500 || status === 0);
    this.rate = options?.rate;
    this.details = options?.details;
  }
}

function toQuery(params: Record<string, unknown>) {
  const search = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') {
      continue;
    }

    if (Array.isArray(value)) {
      if (value.length > 0) {
        search.set(key, value.join(','));
      }
      continue;
    }

    search.set(key, String(value));
  }

  const query = search.toString();
  return query ? `?${query}` : '';
}

function normalizeError(status: number, payload: unknown, rate: LifiRateMeta) {
  const upstreamUnavailable = status === 530 || status === 503 || status === 502;

  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    const message =
      upstreamUnavailable
        ? 'LI.FI upstream is temporarily unavailable. Please retry in a few seconds.'
        :
      typeof record.message === 'string'
        ? record.message
        : typeof record.error === 'string'
          ? record.error
          : `LI.FI request failed with status ${status}`;

    return new LifiError(message, status, {
      code: typeof record.code === 'string' ? record.code : undefined,
      retriable: status >= 500 || status === 429,
      rate,
      details: payload,
    });
  }

  return new LifiError(upstreamUnavailable ? 'LI.FI upstream is temporarily unavailable. Please retry in a few seconds.' : `LI.FI request failed with status ${status}`, status, {
    retriable: status >= 500 || status === 429,
    rate,
    details: payload,
  });
}

async function request<T>(path: string, init?: RequestInit): Promise<LifiApiResponse<T>> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), LIFI_REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${LIFI_BASE_URL}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        accept: 'application/json',
        ...(init?.headers ?? {}),
      },
    });

    const rate = {
      limit: Number(response.headers.get('ratelimit-limit') || 0) || undefined,
      remaining: Number(response.headers.get('ratelimit-remaining') || 0) || undefined,
      resetSec: Number(response.headers.get('ratelimit-reset') || 0) || undefined,
    } satisfies LifiRateMeta;

    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw normalizeError(response.status, payload, rate);
    }

    return {data: payload as T, rate};
  } catch (error) {
    if (error instanceof LifiError) {
      throw error;
    }

    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new LifiError('The LI.FI request timed out. Please narrow the query or retry.', 504, {
        retriable: true,
      });
    }

    throw new LifiError(error instanceof Error ? error.message : 'Unknown LI.FI request failure');
  } finally {
    window.clearTimeout(timeoutId);
  }
}

async function requestEarn<T>(path: string, init?: RequestInit): Promise<LifiApiResponse<T>> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), LIFI_REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${EARN_BASE_URL}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        accept: 'application/json',
        ...(init?.headers ?? {}),
      },
    });

    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw normalizeError(response.status, payload, {});
    }

    return {data: payload as T, rate: {}};
  } catch (error) {
    if (error instanceof LifiError) {
      throw error;
    }

    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new LifiError('The LI.FI Earn request timed out. Please narrow the query or retry.', 504, {
        retriable: true,
      });
    }

    throw new LifiError(error instanceof Error ? error.message : 'Unknown LI.FI Earn request failure');
  } finally {
    window.clearTimeout(timeoutId);
  }
}

async function requestApi<T>(path: string, init?: RequestInit): Promise<LifiApiResponse<T>> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), LIFI_REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        accept: 'application/json',
        ...(init?.headers ?? {}),
      },
    });

    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw normalizeError(response.status, payload, {});
    }

    return {data: payload as T, rate: {}};
  } catch (error) {
    if (error instanceof LifiError) {
      throw error;
    }

    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new LifiError('The API request timed out. Please retry.', 504, {
        retriable: true,
      });
    }

    throw new LifiError(error instanceof Error ? error.message : 'Unknown API request failure');
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export const lifiApi = {
  getChains() {
    return request<ChainsResponse>('/chains');
  },
  getTokens(chains: Array<number | string>) {
    return request<TokensResponse>(`/tokens${toQuery({chains})}`);
  },
  getConnections(query: ConnectionsQuery) {
    return request<ConnectionsResponse>(`/connections${toQuery(query as unknown as Record<string, unknown>)}`);
  },
  getQuote(query: QuoteQuery) {
    return request<QuoteResponse>(`/quote${toQuery(query as unknown as Record<string, unknown>)}`);
  },
  getContractCallsQuote(payload: ContractCallsQuoteRequest) {
    return request<QuoteResponse>('/quote/contractCalls', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
  },
  getRoutes(payload: RoutesRequest) {
    return request<RoutesResponse>('/advanced/routes', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
  },
  getStatus(query: StatusQuery) {
    return request<StatusResponse>(`/status${toQuery(query as unknown as Record<string, unknown>)}`);
  },
  getTools(chains?: Array<number | string>) {
    return request<ToolsResponse>(`/tools${toQuery({chains})}`);
  },
  getEarnVaults(query: EarnVaultsQuery) {
    return requestEarn<EarnVaultsResponse>(`/vaults${toQuery(query as unknown as Record<string, unknown>)}`);
  },
  getTreasuryReport(address?: string) {
    return requestApi<TreasuryReportResponse>(`/treasury/report${toQuery({address})}`);
  },
  createTreasuryAutomationProposal(payload: TreasuryAutomationProposalRequest) {
    return requestApi<TreasuryAutomationProposalResponse>('/treasury/automation/proposals', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
  },
  getSafeProposalStatus(safeTxHash: string) {
    return requestApi<SafeMultisigProposalStatusResponse>(`/treasury/automation/proposals/${encodeURIComponent(safeTxHash)}`);
  },
};
