const envApiBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '');
export const API_BASE_URL = envApiBase || (import.meta.env.DEV ? 'http://localhost:8787' : '');
const SNAPSHOT_API_TIMEOUT_MS = 20_000;

export interface SnapshotProposalPayload {
  space: string;
  type: string;
  title: string;
  body: string;
  discussion?: string;
  choices: string[];
  start: number;
  end: number;
  snapshot: string | number;
  plugins: Record<string, unknown>;
  app: string;
  metadata?: Record<string, unknown>;
}

export interface SnapshotPreviewResponse {
  ok: boolean;
  payload: SnapshotProposalPayload;
}

export interface SnapshotCreateResponse {
  ok: boolean;
  payload: SnapshotProposalPayload;
  proposal: unknown;
  signer: string;
  hubUrl: string;
}

export interface SnapshotProposalStatusResponse {
  ok: boolean;
  status: {
    proposalId: string;
    title: string;
    state: string;
    choices: string[];
    scores: number[];
    scoresTotal: number;
    end: number;
    votes: {
      total: number;
      for: number;
      against: number;
      abstain: number;
    };
    passedByRule: boolean;
    rawVotes: Array<{
      voter: string;
      choice: number | string;
      vp?: number;
      created?: number;
    }>;
  };
}

interface SnapshotErrorBody {
  ok?: boolean;
  code?: string;
  message?: string;
}

async function requestSnapshot<T>(path: string, payload?: unknown): Promise<T> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), SNAPSHOT_API_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method: payload ? 'POST' : 'GET',
      headers: {
        accept: 'application/json',
        ...(payload ? {'content-type': 'application/json'} : {}),
      },
      body: payload ? JSON.stringify(payload) : undefined,
      signal: controller.signal,
    });

    const data = (await response.json().catch(() => ({}))) as SnapshotErrorBody;
    if (!response.ok) {
      const message = data.message || `Snapshot API failed (${response.status})`;
      const code = data.code ? ` [${data.code}]` : '';
      throw new Error(`${message}${code}`);
    }

    return data as T;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error('Snapshot API timeout. Check backend service and retry.');
    }
    throw error instanceof Error ? error : new Error('Unknown Snapshot API error');
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export function previewSnapshotProposal(input: Record<string, unknown>) {
  return requestSnapshot<SnapshotPreviewResponse>('/api/snapshot/proposals/preview', input);
}

export function createSnapshotProposal(payload: SnapshotProposalPayload) {
  return requestSnapshot<SnapshotCreateResponse>('/api/snapshot/proposals/create', {payload});
}

export function getSnapshotHealth() {
  return requestSnapshot<Record<string, unknown>>('/api/snapshot/health');
}

export function getSnapshotProposalStatus(proposalId: string) {
  return requestSnapshot<SnapshotProposalStatusResponse>(`/api/snapshot/proposals/${encodeURIComponent(proposalId)}/status`);
}
