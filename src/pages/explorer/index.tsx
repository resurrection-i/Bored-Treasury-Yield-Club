import {useMemo, useState} from 'react';
import {Code2, Play, RotateCcw, Terminal} from 'lucide-react';
import {GlassPanel} from '@/components/aurora/GlassPanel';
import {PageHeader} from '@/components/aurora/PageHeader';
import {ErrorState} from '@/components/feedback/ErrorState';
import {LoadingState} from '@/components/feedback/LoadingState';
import {LifiError, lifiApi} from '@/services/lifi/client';
import {DEFAULT_DEMO_ADDRESS} from '@/features/lifi/model/constants';
import {LIFI_BASE_URL} from '@/services/lifi/config';
import type {ConnectionsQuery, LifiRateMeta, QuoteQuery, RoutesRequest, StatusQuery} from '@/features/lifi/model/types';

type ExplorerEndpoint = 'chains' | 'tools' | 'tokens' | 'connections' | 'quote' | 'routes' | 'status';

interface EndpointConfig {
  label: string;
  method: 'GET' | 'POST';
  path: string;
  description: string;
  sampleParams: Record<string, unknown>;
}

const ENDPOINTS: Record<ExplorerEndpoint, EndpointConfig> = {
  chains: {
    label: 'chains',
    method: 'GET',
    path: '/chains',
    description: 'Get all supported chains from LI.FI.',
    sampleParams: {},
  },
  tools: {
    label: 'tools',
    method: 'GET',
    path: '/tools',
    description: 'Get supported bridges and exchanges.',
    sampleParams: {chains: [1, 42161, 10]},
  },
  tokens: {
    label: 'tokens',
    method: 'GET',
    path: '/tokens',
    description: 'Get token lists for specific chains.',
    sampleParams: {chains: [1, 42161, 10]},
  },
  connections: {
    label: 'connections',
    method: 'GET',
    path: '/connections',
    description: 'Probe available bridge/exchange connections.',
    sampleParams: {
      fromChain: 42161,
      toChain: 10,
      fromToken: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831',
      toToken: '0x0b2c639c533813f4aa9d7837caf62653d097ff85',
    },
  },
  quote: {
    label: 'quote',
    method: 'GET',
    path: '/quote',
    description: 'Get best quote for a route request.',
    sampleParams: {
      fromChain: 42161,
      toChain: 10,
      fromToken: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831',
      toToken: '0x0b2c639c533813f4aa9d7837caf62653d097ff85',
      fromAmount: '1000000',
      fromAddress: DEFAULT_DEMO_ADDRESS,
      toAddress: DEFAULT_DEMO_ADDRESS,
      order: 'CHEAPEST',
      slippage: 0.005,
    },
  },
  routes: {
    label: 'routes',
    method: 'POST',
    path: '/advanced/routes',
    description: 'Compute route candidates using POST payload.',
    sampleParams: {
      fromChainId: 42161,
      toChainId: 10,
      fromTokenAddress: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831',
      toTokenAddress: '0x0b2c639c533813f4aa9d7837caf62653d097ff85',
      fromAmount: '1000000',
      fromAddress: DEFAULT_DEMO_ADDRESS,
      toAddress: DEFAULT_DEMO_ADDRESS,
    },
  },
  status: {
    label: 'status',
    method: 'GET',
    path: '/status',
    description: 'Track transfer status by transaction hash.',
    sampleParams: {txHash: ''},
  },
};

interface ExplorerRequestSnapshot {
  method: 'GET' | 'POST';
  path: string;
  payload?: Record<string, unknown>;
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

function parseChains(value: unknown) {
  if (!value) {
    return undefined;
  }

  if (Array.isArray(value)) {
    const parsed = value
      .map((item) => (typeof item === 'number' || typeof item === 'string' ? item : undefined))
      .filter((item): item is number | string => item !== undefined);
    return parsed.length > 0 ? parsed : undefined;
  }

  if (typeof value === 'string') {
    const parsed = value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    return parsed.length > 0 ? parsed : undefined;
  }

  return undefined;
}

function buildRequest(endpoint: ExplorerEndpoint, params: Record<string, unknown>): ExplorerRequestSnapshot {
  switch (endpoint) {
    case 'chains':
      return {method: 'GET', path: '/chains'};
    case 'tools': {
      const chains = parseChains(params.chains);
      return {method: 'GET', path: `/tools${toQuery({chains})}`};
    }
    case 'tokens': {
      const chains = parseChains(params.chains);
      return {method: 'GET', path: `/tokens${toQuery({chains})}`};
    }
    case 'connections':
      return {method: 'GET', path: `/connections${toQuery(params)}`};
    case 'quote':
      return {method: 'GET', path: `/quote${toQuery(params)}`};
    case 'status':
      return {method: 'GET', path: `/status${toQuery(params)}`};
    case 'routes':
      return {method: 'POST', path: '/advanced/routes', payload: params};
    default:
      return {method: 'GET', path: '/chains'};
  }
}

async function runExplorerRequest(endpoint: ExplorerEndpoint, params: Record<string, unknown>) {
  switch (endpoint) {
    case 'chains':
      return lifiApi.getChains();
    case 'tools':
      return lifiApi.getTools(parseChains(params.chains));
    case 'tokens': {
      const chains = parseChains(params.chains);
      if (!chains || chains.length === 0) {
        throw new Error('The tokens endpoint requires "chains" as a non-empty array.');
      }
      return lifiApi.getTokens(chains);
    }
    case 'connections':
      return lifiApi.getConnections(params as unknown as ConnectionsQuery);
    case 'quote':
      return lifiApi.getQuote(params as unknown as QuoteQuery);
    case 'status': {
      const txHash = typeof params.txHash === 'string' ? params.txHash.trim() : '';
      if (!txHash) {
        throw new Error('The status endpoint requires "txHash".');
      }
      return lifiApi.getStatus(params as unknown as StatusQuery);
    }
    case 'routes':
      return lifiApi.getRoutes(params as unknown as RoutesRequest);
    default:
      return lifiApi.getChains();
  }
}

function buildCurlSnippet(baseUrl: string, request: ExplorerRequestSnapshot) {
  if (request.method === 'GET') {
    return `curl "${baseUrl}${request.path}" \\
  -H "accept: application/json"`;
  }

  return `curl -X POST "${baseUrl}${request.path}" \\
  -H "accept: application/json" \\
  -H "content-type: application/json" \\
  --data-raw '${JSON.stringify(request.payload ?? {}, null, 0)}'`;
}

function buildFetchSnippet(baseUrl: string, request: ExplorerRequestSnapshot) {
  if (request.method === 'GET') {
    return `const response = await fetch("${baseUrl}${request.path}", {\n  headers: { accept: "application/json" },\n});\nconst data = await response.json();`;
  }

  return `const response = await fetch("${baseUrl}${request.path}", {\n  method: "POST",\n  headers: {\n    accept: "application/json",\n    "content-type": "application/json",\n  },\n  body: JSON.stringify(${JSON.stringify(request.payload ?? {}, null, 2)}),\n});\nconst data = await response.json();`;
}

export function ExplorerApiPage() {
  const [endpoint, setEndpoint] = useState<ExplorerEndpoint>('chains');
  const [paramsInput, setParamsInput] = useState(JSON.stringify(ENDPOINTS.chains.sampleParams, null, 2));
  const [responsePayload, setResponsePayload] = useState<unknown>();
  const [requestSnapshot, setRequestSnapshot] = useState<ExplorerRequestSnapshot>({
    method: 'GET',
    path: '/chains',
  });
  const [rate, setRate] = useState<LifiRateMeta>();
  const [isRunning, setIsRunning] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>();

  const selected = ENDPOINTS[endpoint];
  const requestBase = LIFI_BASE_URL.startsWith('http') ? LIFI_BASE_URL : 'https://li.quest/v1';

  const curlSnippet = useMemo(() => buildCurlSnippet(requestBase, requestSnapshot), [requestBase, requestSnapshot]);
  const fetchSnippet = useMemo(() => buildFetchSnippet(requestBase, requestSnapshot), [requestBase, requestSnapshot]);

  const onEndpointChange = (nextEndpoint: ExplorerEndpoint) => {
    setEndpoint(nextEndpoint);
    setParamsInput(JSON.stringify(ENDPOINTS[nextEndpoint].sampleParams, null, 2));
    setErrorMessage(undefined);
  };

  const onResetSample = () => {
    setParamsInput(JSON.stringify(selected.sampleParams, null, 2));
    setErrorMessage(undefined);
  };

  const onRunRequest = async () => {
    let parsedParams: Record<string, unknown>;

    try {
      const parsed = JSON.parse(paramsInput || '{}');
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Request params must be a JSON object.');
      }
      parsedParams = parsed as Record<string, unknown>;
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Invalid JSON input.');
      return;
    }

    setIsRunning(true);
    setErrorMessage(undefined);
    setResponsePayload(undefined);

    const request = buildRequest(endpoint, parsedParams);
    setRequestSnapshot(request);

    try {
      const response = await runExplorerRequest(endpoint, parsedParams);
      setResponsePayload(response.data);
      setRate(response.rate);
    } catch (error) {
      if (error instanceof LifiError) {
        setErrorMessage(`LI.FI error (${error.status || 'N/A'}): ${error.message}`);
      } else {
        setErrorMessage(error instanceof Error ? error.message : 'Unknown explorer request error');
      }
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Explorer"
        title="API Explorer"
        description="Send live requests to LI.FI endpoints, inspect raw JSON responses, and copy request examples."
      />

      <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
        <GlassPanel className="space-y-5 p-6 md:p-8">
          <div className="space-y-2">
            <p className="aurora-kicker">Endpoint</p>
            <select className="aurora-input" value={endpoint} onChange={(event) => onEndpointChange(event.target.value as ExplorerEndpoint)}>
              {Object.entries(ENDPOINTS).map(([key, config]) => (
                <option key={key} value={key}>
                  {config.method} {config.path}
                </option>
              ))}
            </select>
            <p className="text-sm font-medium text-on-surface-variant">{selected.description}</p>
          </div>

          <label className="block text-sm font-bold text-slate-900">
            Request Params (JSON)
            <textarea
              className="aurora-input mt-2 min-h-64 font-mono text-xs leading-6"
              value={paramsInput}
              onChange={(event) => setParamsInput(event.target.value)}
              spellCheck={false}
            />
          </label>

          <div className="flex flex-wrap gap-3">
            <button type="button" className="aurora-button-primary px-4 py-2 text-sm" onClick={onRunRequest} disabled={isRunning}>
              <Play size={16} className="mr-2 inline-block" />
              {isRunning ? 'Sending...' : 'Send Request'}
            </button>
            <button type="button" className="aurora-button-secondary px-4 py-2 text-sm" onClick={onResetSample}>
              <RotateCcw size={16} className="mr-2 inline-block" />
              Reset Sample
            </button>
          </div>
        </GlassPanel>

        <GlassPanel className="space-y-4 p-6 md:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="aurora-kicker">Response</p>
              <p className="text-sm font-medium text-on-surface-variant">
                {requestSnapshot.method} {requestSnapshot.path}
              </p>
            </div>
            <span className="aurora-chip">
              <Code2 size={14} />
              {selected.label}
            </span>
          </div>

          {rate && (rate.limit || rate.remaining || rate.resetSec) ? (
            <div className="rounded-2xl bg-white/45 px-4 py-3 text-xs font-semibold text-on-surface-variant">
              Rate limit: {rate.remaining ?? '--'} / {rate.limit ?? '--'} | reset: {rate.resetSec ?? '--'}s
            </div>
          ) : null}

          {isRunning ? (
            <LoadingState title="Waiting for LI.FI response" lines={5} />
          ) : errorMessage ? (
            <ErrorState title="Explorer request failed" message={errorMessage} />
          ) : (
            <pre className="max-h-[36rem] overflow-auto rounded-2xl bg-white/45 p-4 text-xs">
              {JSON.stringify(responsePayload ?? {hint: 'Send a request to view the raw JSON response.'}, null, 2)}
            </pre>
          )}
        </GlassPanel>
      </div>

      <GlassPanel className="space-y-6 p-6 md:p-8">
        <div className="flex items-center gap-2">
          <Terminal size={18} className="text-primary" />
          <h2 className="text-lg font-extrabold text-slate-900">Request Examples</h2>
        </div>
        <p className="text-sm font-medium text-on-surface-variant">
          Runtime base URL: <code>{requestBase}</code>
        </p>

        <div className="grid gap-4 xl:grid-cols-2">
          <div>
            <p className="aurora-kicker">cURL</p>
            <pre className="mt-2 overflow-auto rounded-2xl bg-white/45 p-4 text-xs">{curlSnippet}</pre>
          </div>
          <div>
            <p className="aurora-kicker">Fetch</p>
            <pre className="mt-2 overflow-auto rounded-2xl bg-white/45 p-4 text-xs">{fetchSnippet}</pre>
          </div>
        </div>
      </GlassPanel>
    </div>
  );
}
