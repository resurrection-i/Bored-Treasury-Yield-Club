import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import lifiRoutes from './lifi.routes.js';
import snapshotRoutes from './snapshot.routes.js';
import treasuryRoutes from './treasury.routes.js';

const app = express();
const port = Number(process.env.API_PORT || 8787);
const corsOrigin = process.env.CORS_ORIGIN || 'http://localhost:3000';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.join(__dirname, 'dist');
const distIndex = path.join(distDir, 'index.html');
const hasBuiltFrontend = fs.existsSync(distIndex);

app.use((req, res, next) => {
  const requestOrigin = req.headers.origin;
  res.header('Access-Control-Allow-Origin', requestOrigin || corsOrigin);
  res.header('Vary', 'Origin');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept');
  res.header('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }

  next();
});

app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'lifi-api-proxy' });
});

app.use('/api', lifiRoutes);
app.use('/api', snapshotRoutes);
app.use('/api', treasuryRoutes);

if (hasBuiltFrontend) {
  app.use(express.static(distDir));

  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) {
      next();
      return;
    }

    res.sendFile(distIndex);
  });
}

app.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`[lifi-api] listening on http://localhost:${port}${hasBuiltFrontend ? ' (serving dist)' : ''}`);
});
