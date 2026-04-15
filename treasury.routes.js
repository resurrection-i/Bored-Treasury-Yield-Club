import express from 'express';
import {createPublicClient, erc20Abi, formatUnits, http} from 'viem';
import {arbitrum, base, mainnet, optimism} from 'viem/chains';
import * as SafeProtocolKit from '@safe-global/protocol-kit';
import * as SafeApiKitModule from '@safe-global/api-kit';
import {OperationType} from '@safe-global/types-kit';

const router = express.Router();

const LIFI_BASE_URL = (process.env.LIFI_BASE_URL || 'https://li.quest/v1').replace(/\/$/, '');
const EARN_BASE_URL = (process.env.EARN_BASE_URL || 'https://earn.li.fi/v1').replace(/\/$/, '');
const LIFI_TIMEOUT_MS = Number(process.env.LIFI_TIMEOUT_MS || 20_000);
const LIFI_API_KEY = process.env.LIFI_API_KEY || '';
const DEFAULT_TREASURY_ADDRESS = (process.env.SAFE_ADDRESS || '').trim();
const SAFE_CHAIN_ID = BigInt(process.env.SAFE_CHAIN_ID || process.env.SNAPSHOT_CHAIN_ID || '8453');
const UPSTREAM_RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504, 530]);
const UPSTREAM_MAX_RETRIES = Number(process.env.LIFI_UPSTREAM_RETRIES || 2);

const Safe = (SafeProtocolKit.default ?? SafeProtocolKit);
const buildSignatureBytes = SafeProtocolKit.buildSignatureBytes;
const SafeApiKit = SafeApiKitModule.default ?? SafeApiKitModule;

function getSafeServiceBaseUrl() {
  const configured = (process.env.SAFE_TX_SERVICE_URL || '').trim().replace(/\/$/, '');
  if (configured) {
    return configured;
  }

  if (SAFE_CHAIN_ID === 8453n) {
    return 'https://safe-transaction-base.safe.global/api';
  }

  return 'https://api.safe.global/tx-service/base/api';
}

const CHAIN_CONFIG = {
  1: {
    chain: mainnet,
    name: 'Ethereum',
    rpcUrl: process.env.ETHEREUM_RPC_URL || 'https://eth.llamarpc.com',
    trackedTokens: [
      {address: '0x0000000000000000000000000000000000000000', symbol: 'ETH', decimals: 18, name: 'Ether', isNative: true},
      {address: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', symbol: 'USDC', decimals: 6, name: 'USD Coin'},
      {address: '0xdAC17F958D2ee523a2206206994597C13D831ec7', symbol: 'USDT', decimals: 6, name: 'Tether USD'},
      {address: '0x6B175474E89094C44Da98b954EedeAC495271d0F', symbol: 'DAI', decimals: 18, name: 'DAI'},
      {address: '0xC02aaA39B223FE8D0A0E5C4F27eAD9083C756Cc2', symbol: 'WETH', decimals: 18, name: 'Wrapped Ether'},
    ],
  },
  10: {
    chain: optimism,
    name: 'Optimism',
    rpcUrl: process.env.OPTIMISM_RPC_URL || 'https://optimism.llamarpc.com',
    trackedTokens: [
      {address: '0x0000000000000000000000000000000000000000', symbol: 'ETH', decimals: 18, name: 'Ether', isNative: true},
      {address: '0x0b2C639c533813f4Aa9D7837CaF62653d097Ff85', symbol: 'USDC', decimals: 6, name: 'USD Coin'},
      {address: '0x94b008aA00579c1307B0EF2c499aD98a8ce58e58', symbol: 'USDT', decimals: 6, name: 'Tether USD'},
      {address: '0xDA10009cBd5D07dd0CeCc66161FC93D7c9000da1', symbol: 'DAI', decimals: 18, name: 'DAI'},
      {address: '0x4200000000000000000000000000000000000006', symbol: 'WETH', decimals: 18, name: 'Wrapped Ether'},
    ],
  },
  42161: {
    chain: arbitrum,
    name: 'Arbitrum',
    rpcUrl: process.env.ARBITRUM_RPC_URL || 'https://arbitrum.llamarpc.com',
    trackedTokens: [
      {address: '0x0000000000000000000000000000000000000000', symbol: 'ETH', decimals: 18, name: 'Ether', isNative: true},
      {address: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831', symbol: 'USDC', decimals: 6, name: 'USD Coin'},
      {address: '0xFd086bC7CD5C481DCC9C85ebe478A1C0b69FCbb9', symbol: 'USDT', decimals: 6, name: 'Tether USD'},
      {address: '0xDA10009cBd5D07dd0CeCc66161FC93D7c9000da1', symbol: 'DAI', decimals: 18, name: 'DAI'},
      {address: '0x82af49447d8a07e3bd95bd0d56f35241523fbab1', symbol: 'WETH', decimals: 18, name: 'Wrapped Ether'},
    ],
  },
  8453: {
    chain: base,
    name: 'Base',
    rpcUrl: process.env.BASE_RPC_URL || process.env.RPC_URL || process.env.VITE_BASE_RPC_URL || 'https://mainnet.base.org',
    trackedTokens: [
      {address: '0x0000000000000000000000000000000000000000', symbol: 'ETH', decimals: 18, name: 'Ether', isNative: true},
      {address: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', symbol: 'USDC', decimals: 6, name: 'USD Coin'},
      {address: '0xfde4C96c8593536E31F229EA8f37b2ADa2699bb2', symbol: 'USDT', decimals: 6, name: 'Tether USD'},
      {address: '0x50c5725949a6f0c72e6c4a641f24049a917db0cb', symbol: 'DAI', decimals: 18, name: 'DAI'},
      {address: '0x4200000000000000000000000000000000000006', symbol: 'WETH', decimals: 18, name: 'Wrapped Ether'},
    ],
  },
};

function toQueryString(query = {}) {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') {
      continue;
    }

    params.set(key, String(value));
  }

  const text = params.toString();
  return text ? `?${text}` : '';
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchJson(url, init) {
  let attempt = 0;

  while (true) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), LIFI_TIMEOUT_MS);

    try {
      const response = await fetch(url, {
        ...init,
        signal: controller.signal,
        headers: {
          accept: 'application/json',
          ...(LIFI_API_KEY ? {'x-lifi-api-key': LIFI_API_KEY} : {}),
          ...(init?.headers ?? {}),
        },
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const message = typeof payload?.message === 'string' ? payload.message : `Request failed (${response.status})`;
        if (UPSTREAM_RETRYABLE_STATUS.has(response.status) && attempt < UPSTREAM_MAX_RETRIES) {
          attempt += 1;
          await sleep(400 * attempt);
          continue;
        }

        throw new Error(message);
      }

      return payload;
    } catch (error) {
      if (attempt >= UPSTREAM_MAX_RETRIES) {
        throw error;
      }

      attempt += 1;
      await sleep(400 * attempt);
    } finally {
      clearTimeout(timer);
    }
  }
}

async function getTokenMetadataMap(chainIds) {
  const response = await fetchJson(`${LIFI_BASE_URL}/tokens${toQueryString({chains: chainIds.join(',')})}`);
  const map = new Map();

  for (const [chainId, tokens] of Object.entries(response.tokens || {})) {
    for (const token of tokens || []) {
      if (!token?.address) {
        continue;
      }

      map.set(`${chainId}:${String(token.address).toLowerCase()}`, token);
      map.set(`${chainId}:symbol:${String(token.symbol || '').toUpperCase()}`, token);
    }
  }

  return map;
}

function getPublicClient(chainId) {
  const config = CHAIN_CONFIG[chainId];
  if (!config) {
    throw new Error(`Unsupported treasury chain ${chainId}`);
  }

  return createPublicClient({
    chain: config.chain,
    transport: http(config.rpcUrl),
  });
}

function parseUsd(value) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
}

function roundUsd(value) {
  return Math.round(value * 100) / 100;
}

function normalizeSafeValue(value) {
  if (typeof value === 'bigint') {
    return value.toString();
  }

  const text = String(value ?? '').trim();
  if (!text) {
    return '0';
  }

  if (/^0x[0-9a-f]+$/i.test(text)) {
    return BigInt(text).toString();
  }

  return text;
}

async function loadIdleBalances(address, tokenMetadataMap) {
  const positions = [];

  for (const [chainIdText, config] of Object.entries(CHAIN_CONFIG)) {
    const chainId = Number(chainIdText);
    try {
      const client = getPublicClient(chainId);
      const nativeToken = config.trackedTokens.find((token) => token.isNative);

      if (nativeToken) {
        const balance = await client.getBalance({address});
        if (balance > 0n) {
          const metadata =
            tokenMetadataMap.get(`${chainId}:${nativeToken.address.toLowerCase()}`) ??
            tokenMetadataMap.get(`${chainId}:symbol:${nativeToken.symbol.toUpperCase()}`);
          const amount = Number(formatUnits(balance, nativeToken.decimals));
          const priceUsd = parseUsd(metadata?.priceUSD);
          const valueUsd = amount * priceUsd;

          positions.push({
            kind: 'idle',
            chainId,
            chainName: config.name,
            asset: {
              address: nativeToken.address,
              symbol: nativeToken.symbol,
              name: metadata?.name || nativeToken.name,
              decimals: nativeToken.decimals,
            },
            amount,
            valueUsd,
            priceUsd,
            venueLabel: 'Safe reserve',
          });
        }
      }

      const erc20Tokens = config.trackedTokens.filter((token) => !token.isNative);
      if (erc20Tokens.length === 0) {
        continue;
      }

      const contracts = erc20Tokens.map((token) => ({
        address: token.address,
        abi: erc20Abi,
        functionName: 'balanceOf',
        args: [address],
      }));
      const balances = await client.multicall({contracts, allowFailure: true});

      balances.forEach((entry, index) => {
        if (entry.status !== 'success' || !entry.result || entry.result <= 0n) {
          return;
        }

        const token = erc20Tokens[index];
        const metadata =
          tokenMetadataMap.get(`${chainId}:${token.address.toLowerCase()}`) ??
          tokenMetadataMap.get(`${chainId}:symbol:${token.symbol.toUpperCase()}`);
        const amount = Number(formatUnits(entry.result, token.decimals));
        const priceUsd = parseUsd(metadata?.priceUSD);
        const valueUsd = amount * priceUsd;

        positions.push({
          kind: 'idle',
          chainId,
          chainName: config.name,
          asset: {
            address: token.address,
            symbol: metadata?.symbol || token.symbol,
            name: metadata?.name || token.name,
            decimals: token.decimals,
          },
          amount,
          valueUsd,
          priceUsd,
          venueLabel: 'Safe reserve',
        });
      });
    } catch (error) {
      console.warn(`[treasury] skipping chain ${config.name} (${chainId}):`, error instanceof Error ? error.message : error);
    }
  }

  return positions
    .filter((position) => position.valueUsd > 0.01 || position.amount > 0)
    .sort((left, right) => right.valueUsd - left.valueUsd);
}

async function getVaultCatalog(chainId) {
  const response = await fetchJson(`${EARN_BASE_URL}/earn/vaults${toQueryString({chainId, limit: 100})}`);
  return Array.isArray(response.data) ? response.data : [];
}

function matchVaultForPosition(position, vaults) {
  return vaults.find((vault) => {
    if (String(vault.protocol?.name || '').toLowerCase() !== String(position.protocolName || '').toLowerCase()) {
      return false;
    }

    return (vault.underlyingTokens || []).some(
      (token) => String(token.address || '').toLowerCase() === String(position.asset?.address || '').toLowerCase(),
    );
  });
}

async function loadYieldPositions(address) {
  const response = await fetchJson(`${EARN_BASE_URL}/earn/portfolio/${address}/positions`);
  const positions = Array.isArray(response.positions) ? response.positions : [];
  const vaultsByChain = new Map();

  const normalized = [];
  for (const position of positions) {
    const chainId = Number(position.chainId);
    if (!vaultsByChain.has(chainId)) {
      vaultsByChain.set(chainId, await getVaultCatalog(chainId));
    }

    const vault = matchVaultForPosition(position, vaultsByChain.get(chainId) || []);
    const apy = Number(vault?.analytics?.apy?.total ?? 0) || 0;
    const valueUsd = parseUsd(position.balanceUsd);
    const amount = Number(position.balanceNative || 0) || 0;

    normalized.push({
      kind: 'yielding',
      chainId,
      chainName: CHAIN_CONFIG[chainId]?.name || `Chain ${chainId}`,
      asset: {
        address: position.asset?.address || '0x0000000000000000000000000000000000000000',
        symbol: position.asset?.symbol || 'UNKNOWN',
        name: position.asset?.name || position.asset?.symbol || 'Unknown asset',
        decimals: Number(position.asset?.decimals || 18),
      },
      amount,
      valueUsd,
      protocolName: position.protocolName || 'unknown',
      venueLabel: vault?.name || position.protocolName || 'Yield position',
      apy,
      projectedAnnualYieldUsd: valueUsd * (apy / 100),
    });
  }

  return normalized.sort((left, right) => right.valueUsd - left.valueUsd);
}

function aggregateChainDistribution(positions) {
  const distribution = new Map();

  for (const position of positions) {
    const current = distribution.get(position.chainId) || {
      chainId: position.chainId,
      chainName: position.chainName,
      valueUsd: 0,
      idleValueUsd: 0,
      yieldingValueUsd: 0,
    };

    current.valueUsd += position.valueUsd;
    if (position.kind === 'yielding') {
      current.yieldingValueUsd += position.valueUsd;
    } else {
      current.idleValueUsd += position.valueUsd;
    }

    distribution.set(position.chainId, current);
  }

  return [...distribution.values()].sort((left, right) => right.valueUsd - left.valueUsd);
}

function buildReport(address, idlePositions, yieldPositions) {
  const allPositions = [...yieldPositions, ...idlePositions];
  const idleValueUsd = idlePositions.reduce((sum, position) => sum + position.valueUsd, 0);
  const yieldingValueUsd = yieldPositions.reduce((sum, position) => sum + position.valueUsd, 0);
  const totalValueUsd = idleValueUsd + yieldingValueUsd;
  const projectedAnnualYieldUsd = yieldPositions.reduce((sum, position) => sum + (position.projectedAnnualYieldUsd || 0), 0);
  const currentYieldingPosition = yieldPositions[0] || null;

  return {
    address,
    updatedAt: new Date().toISOString(),
    totalValueUsd: roundUsd(totalValueUsd),
    idleValueUsd: roundUsd(idleValueUsd),
    yieldingValueUsd: roundUsd(yieldingValueUsd),
    idleShare: totalValueUsd > 0 ? idleValueUsd / totalValueUsd : 0,
    yieldingShare: totalValueUsd > 0 ? yieldingValueUsd / totalValueUsd : 0,
    projectedAnnualYieldUsd: roundUsd(projectedAnnualYieldUsd),
    currentYieldingPosition: currentYieldingPosition
      ? {
          protocolName: currentYieldingPosition.protocolName,
          chainId: currentYieldingPosition.chainId,
          chainName: currentYieldingPosition.chainName,
          assetSymbol: currentYieldingPosition.asset.symbol,
          assetAddress: currentYieldingPosition.asset.address,
          apy: currentYieldingPosition.apy,
          valueUsd: roundUsd(currentYieldingPosition.valueUsd),
          venueLabel: currentYieldingPosition.venueLabel,
        }
      : null,
    positions: {
      idle: idlePositions.map((position) => ({
        ...position,
        valueUsd: roundUsd(position.valueUsd),
      })),
      yielding: yieldPositions.map((position) => ({
        ...position,
        valueUsd: roundUsd(position.valueUsd),
        projectedAnnualYieldUsd: roundUsd(position.projectedAnnualYieldUsd || 0),
      })),
    },
    chainDistribution: aggregateChainDistribution(allPositions).map((chain) => ({
      ...chain,
      valueUsd: roundUsd(chain.valueUsd),
      idleValueUsd: roundUsd(chain.idleValueUsd),
      yieldingValueUsd: roundUsd(chain.yieldingValueUsd),
    })),
  };
}

function initSafeApiKit() {
  if (!process.env.SAFE_API_KEY && !process.env.SAFE_TX_SERVICE_URL) {
    throw new Error('Set SAFE_API_KEY or SAFE_TX_SERVICE_URL before proposing Safe transactions');
  }

  return new SafeApiKit({
    chainId: SAFE_CHAIN_ID,
    txServiceUrl: getSafeServiceBaseUrl(),
    apiKey: process.env.SAFE_TX_SERVICE_URL ? undefined : process.env.SAFE_API_KEY || undefined,
  });
}

async function postSafeProposalV1({safeAddress, safeTransactionData, safeTxHash, senderAddress, senderSignature}) {
  const txServiceBaseUrl = getSafeServiceBaseUrl();
  const response = await fetch(`${txServiceBaseUrl}/v1/safes/${safeAddress}/multisig-transactions/`, {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      ...(process.env.SAFE_API_KEY ? {'x-api-key': process.env.SAFE_API_KEY} : {}),
    },
    body: JSON.stringify({
      ...safeTransactionData,
      contractTransactionHash: safeTxHash,
      sender: senderAddress,
      signature: senderSignature,
      origin: 'Aurora Treasury governance bridge',
    }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message =
      typeof payload?.nonFieldErrors?.[0] === 'string'
        ? payload.nonFieldErrors[0]
        : typeof payload?.detail === 'string'
          ? payload.detail
          : typeof payload?.message === 'string'
            ? payload.message
            : `Safe tx-service rejected proposal (${response.status})`;
    throw new Error(message);
  }

  return payload;
}

async function createPendingSafeProposal(safePayload) {
  const safeAddress = (process.env.SAFE_ADDRESS || '').trim();
  const signer = (process.env.SAFE_OWNER_PRIVATE_KEY || '').trim();
  const senderAddress = (process.env.SAFE_OWNER_ADDRESS || '').trim();
  const rpcUrl = (process.env.RPC_URL || process.env.BASE_RPC_URL || '').trim();

  if (!safeAddress || !signer || !senderAddress || !rpcUrl) {
    throw new Error('Missing Safe proposer configuration in environment variables');
  }

  const protocolKit = await Safe.init({
    provider: rpcUrl,
    signer,
    safeAddress,
  });
  const normalizedValue = normalizeSafeValue(safePayload.value);

  const safeTransaction = await protocolKit.createTransaction({
    transactions: [
      {
        to: safePayload.to,
        value: normalizedValue,
        data: safePayload.data,
        operation: OperationType.Call,
      },
    ],
  });

  const safeTxHash = await protocolKit.getTransactionHash(safeTransaction);
  const signature = await protocolKit.signHash(safeTxHash);
  const apiKit = initSafeApiKit();

  const senderSignature = buildSignatureBytes([signature]);

  try {
    await apiKit.proposeTransaction({
      safeAddress,
      safeTransactionData: safeTransaction.data,
      safeTxHash,
      senderAddress,
      senderSignature,
    });
  } catch (error) {
    console.warn('[treasury] Safe API v2 proposal failed, falling back to v1:', error instanceof Error ? error.message : error);
    await postSafeProposalV1({
      safeAddress,
      safeTransactionData: safeTransaction.data,
      safeTxHash,
      senderAddress,
      senderSignature,
    });
  }

  return {
    safeAddress,
    safeTxHash,
    transactionData: safeTransaction.data,
  };
}

async function getPendingSafeProposalStatus(safeTxHash) {
  if (!safeTxHash) {
    throw new Error('Missing safeTxHash');
  }

  const txServiceBaseUrl = getSafeServiceBaseUrl();
  const payload = await fetchJson(`${txServiceBaseUrl}/v1/multisig-transactions/${safeTxHash}/`, {
    headers: {
      ...(process.env.SAFE_API_KEY ? {'x-api-key': process.env.SAFE_API_KEY} : {}),
    },
  });

  return {
    safeTxHash,
    safeAddress: payload.safe || payload.safeAddress || DEFAULT_TREASURY_ADDRESS,
    nonce: typeof payload.nonce === 'number' ? payload.nonce : Number(payload.nonce || 0) || undefined,
    confirmationsSubmitted: Array.isArray(payload.confirmations) ? payload.confirmations.length : Number(payload.confirmationsSubmitted || 0) || 0,
    confirmationsRequired: typeof payload.confirmationsRequired === 'number'
      ? payload.confirmationsRequired
      : Number(payload.confirmationsRequired || 0) || undefined,
    executed: Boolean(payload.isExecuted ?? payload.executedAt),
    trusted: typeof payload.trusted === 'boolean' ? payload.trusted : undefined,
    proposer: payload.proposer || payload.submittedBy || undefined,
    submissionDate: payload.submissionDate || payload.created || undefined,
  };
}

router.get('/treasury/report', async (req, res) => {
  const requestedAddress = typeof req.query.address === 'string' ? req.query.address.trim() : '';
  const address = requestedAddress || DEFAULT_TREASURY_ADDRESS;

  if (!address) {
    res.status(400).json({message: 'Missing treasury address', code: 'TREASURY_ADDRESS_REQUIRED'});
    return;
  }

  try {
    const tokenMetadataMap = await getTokenMetadataMap(Object.keys(CHAIN_CONFIG));
    const [idlePositions, yieldPositions] = await Promise.all([
      loadIdleBalances(address, tokenMetadataMap),
      loadYieldPositions(address),
    ]);

    res.json({
      ok: true,
      report: buildReport(address, idlePositions, yieldPositions),
    });
  } catch (error) {
    res.status(502).json({
      message: error instanceof Error ? error.message : 'Failed to load treasury report',
      code: 'TREASURY_REPORT_FAILED',
    });
  }
});

router.post('/treasury/automation/proposals', async (req, res) => {
  const safePayload = req.body?.safePayload;
  const trigger = req.body?.trigger;

  if (!safePayload?.to || safePayload?.value === undefined || !safePayload?.data) {
    res.status(400).json({message: 'safePayload.to/value/data are required', code: 'SAFE_PAYLOAD_REQUIRED'});
    return;
  }

  try {
    const proposal = await createPendingSafeProposal(safePayload);
    res.json({
      ok: true,
      proposal,
      trigger: trigger || null,
      createdAt: new Date().toISOString(),
    });
  } catch (error) {
    res.status(502).json({
      message: error instanceof Error ? error.message : 'Failed to create pending Safe proposal',
      code: 'SAFE_PROPOSAL_FAILED',
    });
  }
});

router.get('/treasury/automation/proposals/:safeTxHash', async (req, res) => {
  const safeTxHash = typeof req.params.safeTxHash === 'string' ? req.params.safeTxHash.trim() : '';

  if (!safeTxHash) {
    res.status(400).json({message: 'Missing safeTxHash', code: 'SAFE_TX_HASH_REQUIRED'});
    return;
  }

  try {
    const proposal = await getPendingSafeProposalStatus(safeTxHash);
    res.json({
      ok: true,
      proposal,
    });
  } catch (error) {
    res.status(502).json({
      message: error instanceof Error ? error.message : 'Failed to load Safe proposal status',
      code: 'SAFE_PROPOSAL_STATUS_FAILED',
    });
  }
});

export default router;
