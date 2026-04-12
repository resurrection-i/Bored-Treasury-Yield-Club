import express from 'express';
import {buildProposalPayload, createSnapshotProposal, readSnapshotConfig} from './snapshot.service.js';

const router = express.Router();

router.get('/snapshot/health', (_req, res) => {
  const config = readSnapshotConfig();
  res.json({
    ok: true,
    hubUrl: config.hubUrl,
    configured: {
      space: Boolean(config.space),
      privateKey: Boolean(config.privateKey),
      safeAddress: Boolean(config.safeAddress),
      chainId: Boolean(config.chainId),
    },
  });
});

router.post('/snapshot/proposals/preview', (req, res) => {
  try {
    const payload = buildProposalPayload(req.body, readSnapshotConfig());
    res.json({
      ok: true,
      payload,
    });
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error ? error.code : 'SNAPSHOT_PREVIEW_FAILED';
    const message = error instanceof Error ? error.message : 'Unknown snapshot preview failure';
    res.status(400).json({ok: false, code, message});
  }
});

router.post('/snapshot/proposals/create', async (req, res) => {
  try {
    const input = req.body && typeof req.body === 'object' && 'payload' in req.body ? req.body.payload : req.body;
    const payload = buildProposalPayload(input, readSnapshotConfig());
    const created = await createSnapshotProposal(payload, readSnapshotConfig());

    res.json({
      ok: true,
      payload,
      proposal: created.result,
      signer: created.signer,
      hubUrl: created.hubUrl,
    });
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error ? error.code : 'SNAPSHOT_CREATE_FAILED';
    const message = error instanceof Error ? error.message : 'Unknown snapshot create failure';
    const status = code === 'SNAPSHOT_CONFIG_ERROR' || code === 'SNAPSHOT_INVALID_INPUT' ? 400 : 502;
    res.status(status).json({ok: false, code, message});
  }
});

export default router;
