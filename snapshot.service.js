import snapshot from '@snapshot-labs/snapshot.js';
import {Wallet} from '@ethersproject/wallet';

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

export async function createSnapshotProposal(payload, config = readSnapshotConfig()) {
  if (!config.privateKey) {
    const error = new Error('Missing SNAPSHOT_PRIVATE_KEY');
    error.code = 'SNAPSHOT_CONFIG_ERROR';
    throw error;
  }

  const client = new snapshot.Client712(config.hubUrl || DEFAULT_HUB_URL);
  const wallet = new Wallet(config.privateKey);

  const result = await client.proposal(wallet, wallet.address, payload);
  return {
    result,
    signer: wallet.address,
    hubUrl: config.hubUrl || DEFAULT_HUB_URL,
  };
}
