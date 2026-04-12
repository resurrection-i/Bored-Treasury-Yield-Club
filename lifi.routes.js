import express from 'express';

const router = express.Router();

const LIFI_BASE_URL = (process.env.LIFI_BASE_URL || 'https://li.quest/v1').replace(/\/$/, '');
const LIFI_TIMEOUT_MS = Number(process.env.LIFI_TIMEOUT_MS || 20_000);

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
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LIFI_TIMEOUT_MS);

  try {
    const response = await fetch(`${LIFI_BASE_URL}${path}${toQueryString(query)}`, {
      method,
      headers: {
        accept: 'application/json',
        ...(method === 'POST' ? {'content-type': 'application/json'} : {}),
      },
      body: method === 'POST' ? JSON.stringify(body ?? {}) : undefined,
      signal: controller.signal,
    });

    const payload = await response.json().catch(() => ({}));
    return {ok: response.ok, status: response.status, payload};
  } finally {
    clearTimeout(timer);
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
router.get('/lifi/status', (req, res) => handleGet(req, res, '/status'));
router.post('/lifi/advanced/routes', (req, res) => handlePost(req, res, '/advanced/routes'));

router.get('/lifi/health', (_req, res) => {
  res.json({
    ok: true,
    baseUrl: LIFI_BASE_URL,
    timeoutMs: LIFI_TIMEOUT_MS,
  });
});

export default router;
