import snapshot from '@snapshot-labs/snapshot.js';
import {Wallet} from '@ethersproject/wallet';
import { JsonRpcProvider } from 'ethers';

const DEFAULT_CHOICES = ['For', 'Against', 'Abstain'];
const DEFAULT_APP_NAME = 'lifi-fullstack-b';
const DEFAULT_HUB_URL = 'https://hub.snapshot.org';

function asObject(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {};
  }
  return value;
}

function asString(value) {
  if (typeof value !== 'string') {
    return '';
  }
  return value.trim();
}

function toUnix(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.floor(value);
  }

  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return Math.floor(parsed);
    }
  }

  return undefined;
}

function toChoices(value) {
  if (!Array.isArray(value) || value.length === 0) {
    return DEFAULT_CHOICES;
  }

  const normalized = value
    .map((item) => asString(item))
    .filter(Boolean);

  return normalized.length > 0 ? normalized : DEFAULT_CHOICES;
}

function sanitizePlugins(value) {
  const plugins = asObject(value);
  return plugins;
}

function validateBaseInput(input) {
  const title = asString(input.title);
  const body = asString(input.body);

  if (!title) {
    const error = new Error('Missing required field: title');
    error.code = 'SNAPSHOT_INVALID_INPUT';
    throw error;
  }

  if (!body) {
    const error = new Error('Missing required field: body');
    error.code = 'SNAPSHOT_INVALID_INPUT';
    throw error;
  }
}

export function readSnapshotConfig() {
  return {
    space: asString(process.env.SNAPSHOT_SPACE),
    hubUrl: asString(process.env.SNAPSHOT_HUB_URL) || DEFAULT_HUB_URL,
    privateKey: asString(process.env.SNAPSHOT_PRIVATE_KEY),
    chainId: asString(process.env.SNAPSHOT_CHAIN_ID) || undefined,
    safeAddress: asString(process.env.SAFE_ADDRESS),
    osnapPluginName: asString(process.env.OSNAP_PLUGIN_NAME),
    appName: asString(process.env.SNAPSHOT_APP_NAME) || DEFAULT_APP_NAME,
    rpcUrl: asString(process.env.RPC_URL) || undefined,
  };
}

export function buildProposalPayload(rawInput, config = readSnapshotConfig()) {
  const input = asObject(rawInput);
  validateBaseInput(input);

  const now = Math.floor(Date.now() / 1000);
  const start = toUnix(input.start) ?? now + 120;
  const end = toUnix(input.end) ?? start + 3 * 24 * 60 * 60;

  if (end <= start) {
    const error = new Error('Invalid proposal window: end must be greater than start');
    error.code = 'SNAPSHOT_INVALID_INPUT';
    throw error;
  }

  const preferredSpace = asString(input.space) || config.space;
  if (!preferredSpace) {
    const error = new Error('Missing snapshot space. Set SNAPSHOT_SPACE or provide body.space');
    error.code = 'SNAPSHOT_CONFIG_ERROR';
    throw error;
  }

  const metadataInput = asObject(input.metadata);
  const metadata = {
    ...metadataInput,
    safeAddress: asString(metadataInput.safeAddress) || config.safeAddress || undefined,
    targetChainId: metadataInput.targetChainId ?? config.chainId ?? undefined,
    routeSummary: metadataInput.routeSummary ?? input.routeSummary ?? undefined,
    routeRequest: metadataInput.routeRequest ?? input.routeRequest ?? undefined,
    routeResponseSummary: metadataInput.routeResponseSummary ?? input.routeResponseSummary ?? undefined,
    osnapCalldata: metadataInput.osnapCalldata ?? input.osnapCalldata ?? undefined,
    umaAssertionWindow: metadataInput.umaAssertionWindow ?? input.umaAssertionWindow ?? undefined,
  };

  const plugins = sanitizePlugins(input.plugins);
  if (config.osnapPluginName && !plugins[config.osnapPluginName]) {
    plugins[config.osnapPluginName] = {};
  }

  return {
    space: preferredSpace,
    type: asString(input.type) || 'basic',
    title: asString(input.title),
    body: asString(input.body),
    discussion: asString(input.discussion),
    choices: toChoices(input.choices),
    start,
    end,
    snapshot: input.snapshot ?? 'latest',
    plugins,
    app: asString(input.app) || config.appName,
    metadata,
  };
}

async function resolveSnapshotValue(payload, config) {
  if (payload.snapshot !== 'latest') {
    return payload;
  }

  if (!config.rpcUrl) {
    const error = new Error('Missing RPC_URL to resolve latest snapshot block');
    error.code = 'SNAPSHOT_CONFIG_ERROR';
    throw error;
  }

  const provider = new JsonRpcProvider(config.rpcUrl);
  const latestBlock = await provider.getBlockNumber();

  return {
    ...payload,
    snapshot: latestBlock,
  };
}

export async function createSnapshotProposal(payload, config = readSnapshotConfig()) {
  if (!config.privateKey) {
    const error = new Error('Missing SNAPSHOT_PRIVATE_KEY');
    error.code = 'SNAPSHOT_CONFIG_ERROR';
    throw error;
  }

  const client = new snapshot.Client712(config.hubUrl || DEFAULT_HUB_URL);
  const wallet = new Wallet(config.privateKey);
  const normalizedPayload = await resolveSnapshotValue(payload, config);

  const result = await client.proposal(wallet, wallet.address, normalizedPayload);
  return {
    result,
    signer: wallet.address,
    hubUrl: config.hubUrl || DEFAULT_HUB_URL,
    payload: normalizedPayload,
  };
}

function resolveGraphqlUrl(hubUrl) {
  const normalized = (hubUrl || DEFAULT_HUB_URL).replace(/\/$/, '');
  return `${normalized}/graphql`;
}

export async function getSnapshotProposalStatus(proposalId, config = readSnapshotConfig()) {
  const id = asString(proposalId);
  if (!id) {
    const error = new Error('Missing proposal id');
    error.code = 'SNAPSHOT_INVALID_INPUT';
    throw error;
  }

  const query = `
    query ProposalStatus($id: String!) {
      proposal(id: $id) {
        id
        title
        state
        choices
        scores
        scores_total
        end
      }
      votes(first: 1000, where: { proposal: $id }) {
        voter
        choice
        vp
        created
      }
    }
  `;

  const response = await fetch(resolveGraphqlUrl(config.hubUrl), {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      query,
      variables: {id},
    }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.errors) {
    const message = payload?.errors?.[0]?.message || `Snapshot status query failed (${response.status})`;
    const error = new Error(message);
    error.code = 'SNAPSHOT_STATUS_FAILED';
    throw error;
  }

  const proposal = payload?.data?.proposal ?? null;
  const votes = Array.isArray(payload?.data?.votes) ? payload.data.votes : [];
  const forVotes = votes.filter((vote) => Number(vote.choice) === 1);
  const againstVotes = votes.filter((vote) => Number(vote.choice) === 2);
  const abstainVotes = votes.filter((vote) => Number(vote.choice) === 3);

  return {
    proposalId: proposal?.id || id,
    title: proposal?.title || '',
    state: proposal?.state || 'unknown',
    choices: Array.isArray(proposal?.choices) ? proposal.choices : [],
    scores: Array.isArray(proposal?.scores) ? proposal.scores : [],
    scoresTotal: Number(proposal?.scores_total || 0) || 0,
    end: Number(proposal?.end || 0) || 0,
    votes: {
      total: votes.length,
      for: forVotes.length,
      against: againstVotes.length,
      abstain: abstainVotes.length,
    },
    passedByRule: forVotes.length >= 1,
    rawVotes: votes,
  };
}
