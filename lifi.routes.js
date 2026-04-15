import express from 'express';

const router = express.Router();

const LIFI_BASE_URL = (process.env.LIFI_BASE_URL || 'https://li.quest/v1').replace(/\/$/, '');
const EARN_BASE_URL = (process.env.EARN_BASE_URL || 'https://earn.li.fi/v1').replace(/\/$/, '');
const LIFI_TIMEOUT_MS = Number(process.env.LIFI_TIMEOUT_MS || 20_000);
const LIFI_API_KEY = process.env.LIFI_API_KEY || '';
const LIFI_INTEGRATOR = process.env.LIFI_INTEGRATOR || process.env.SNAPSHOT_APP_NAME || 'btyc';
const UPSTREAM_RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504, 530]);
const UPSTREAM_MAX_RETRIES = Number(process.env.LIFI_UPSTREAM_RETRIES || 2);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function toQueryString(query = {}) {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') {
      continue;
    }

    if (Array.isArray(value)) {
      if (value.length > 0) {
        params.set(key, value.join(','));
      }
      continue;
    }

    params.set(key, String(value));
  }

  const text = params.toString();
  return text ? `?${text}` : '';
}

async function forward({method, path, query, body}) {
  let attempt = 0;

  while (true) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), LIFI_TIMEOUT_MS);

    try {
      const headers = {
        accept: 'application/json',
        ...(method === 'POST' ? {'content-type': 'application/json'} : {}),
        ...(LIFI_API_KEY ? {'x-lifi-api-key': LIFI_API_KEY} : {}),
        ...(LIFI_INTEGRATOR ? {'x-lifi-integrator': LIFI_INTEGRATOR} : {}),
      };

      const response = await fetch(`${LIFI_BASE_URL}${path}${toQueryString(query)}`, {
        method,
        headers,
        body: method === 'POST' ? JSON.stringify(body ?? {}) : undefined,
        signal: controller.signal,
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok && UPSTREAM_RETRYABLE_STATUS.has(response.status) && attempt < UPSTREAM_MAX_RETRIES) {
        attempt += 1;
        await sleep(400 * attempt);
        continue;
      }

      return {ok: response.ok, status: response.status, payload};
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


async function forwardEarn({path, query}) {
  let attempt = 0;

  while (true) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), LIFI_TIMEOUT_MS);

    try {
      const response = await fetch(`${EARN_BASE_URL}${path}${toQueryString(query)}`, {
        method: 'GET',
        headers: {
          accept: 'application/json',
        },
        signal: controller.signal,
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok && UPSTREAM_RETRYABLE_STATUS.has(response.status) && attempt < UPSTREAM_MAX_RETRIES) {
        attempt += 1;
        await sleep(400 * attempt);
        continue;
      }

      return {ok: response.ok, status: response.status, payload};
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

async function handleEarnGet(req, res, path) {
  try {
    const result = await forwardEarn({
      path,
      query: req.query,
    });
    res.status(result.status).json(result.payload);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown LI.FI Earn proxy failure';
    res.status(502).json({message, code: 'EARN_PROXY_ERROR'});
  }
}

async function handleGet(req, res, path) {
  try {
    const result = await forward({
      method: 'GET',
      path,
      query: req.query,
    });
    res.status(result.status).json(result.payload);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown LI.FI proxy failure';
    res.status(502).json({message, code: 'LIFI_PROXY_ERROR'});
  }
}

async function handlePost(req, res, path) {
  try {
    const result = await forward({
      method: 'POST',
      path,
      body: req.body,
      query: req.query,
    });
    res.status(result.status).json(result.payload);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown LI.FI proxy failure';
    res.status(502).json({message, code: 'LIFI_PROXY_ERROR'});
  }
}

router.get('/lifi/chains', (req, res) => handleGet(req, res, '/chains'));
router.get('/lifi/tokens', (req, res) => handleGet(req, res, '/tokens'));
router.get('/lifi/tools', (req, res) => handleGet(req, res, '/tools'));
router.get('/lifi/connections', (req, res) => handleGet(req, res, '/connections'));
router.get('/lifi/quote', (req, res) => handleGet(req, res, '/quote'));
router.post('/lifi/quote/contractCalls', (req, res) => handlePost(req, res, '/quote/contractCalls'));
router.get('/lifi/status', (req, res) => handleGet(req, res, '/status'));
router.get('/earn/vaults', (req, res) => handleEarnGet(req, res, '/earn/vaults'));
router.post('/lifi/advanced/routes', (req, res) => handlePost(req, res, '/advanced/routes'));

router.get('/lifi/health', (_req, res) => {
  res.json({
    ok: true,
    baseUrl: LIFI_BASE_URL,
    timeoutMs: LIFI_TIMEOUT_MS,
    hasApiKey: Boolean(LIFI_API_KEY),
    integrator: LIFI_INTEGRATOR,
    earnBaseUrl: EARN_BASE_URL,
  });
});

export default router;
