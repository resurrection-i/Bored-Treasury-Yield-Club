import express from 'express';
import lifiRoutes from './lifi.routes.js';
import snapshotRoutes from './snapshot.routes.js';

const app = express();
const port = Number(process.env.API_PORT || 8787);

app.use(express.json({limit: '1mb'}));

app.get('/api/health', (_req, res) => {
  res.json({ok: true, service: 'lifi-api-proxy'});
});

app.use('/api', lifiRoutes);
app.use('/api', snapshotRoutes);

app.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`[lifi-api] listening on http://localhost:${port}`);
});
