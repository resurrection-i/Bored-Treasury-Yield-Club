import express from 'express';
import {buildProposalPayload, createSnapshotProposal, getSnapshotProposalStatus, readSnapshotConfig} from './snapshot.service.js';

const router = express.Router();

function getSnapshotErrorCode(error, fallback) {
  if (error && typeof error === 'object') {
    if ('code' in error && typeof error.code === 'string' && error.code) {
      return error.code;
    }
    if ('error' in error && typeof error.error === 'string' && error.error) {
      return error.error.toUpperCase();
    }
  }
  return fallback;
}

function getSnapshotErrorMessage(error, fallback) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  if (error && typeof error === 'object') {
    if ('error_description' in error && typeof error.error_description === 'string' && error.error_description) {
      return error.error_description;
    }
    if ('message' in error && typeof error.message === 'string' && error.message) {
      return error.message;
    }
    if ('error' in error && typeof error.error === 'string' && error.error) {
      return error.error;
    }
  }

  return fallback;
}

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
    const code = getSnapshotErrorCode(error, 'SNAPSHOT_PREVIEW_FAILED');
    const message = getSnapshotErrorMessage(error, 'Unknown snapshot preview failure');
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
    const code = getSnapshotErrorCode(error, 'SNAPSHOT_CREATE_FAILED');
    const message = getSnapshotErrorMessage(error, 'Unknown snapshot create failure');
    const status = code === 'SNAPSHOT_CONFIG_ERROR' || code === 'SNAPSHOT_INVALID_INPUT' ? 400 : 502;
    res.status(status).json({ok: false, code, message});
  }
});

router.get('/snapshot/proposals/:id/status', async (req, res) => {
  try {
    const status = await getSnapshotProposalStatus(req.params.id, readSnapshotConfig());
    res.json({
      ok: true,
      status,
    });
  } catch (error) {
    const code = getSnapshotErrorCode(error, 'SNAPSHOT_STATUS_FAILED');
    const message = getSnapshotErrorMessage(error, 'Unknown snapshot status failure');
    const status = code === 'SNAPSHOT_INVALID_INPUT' ? 400 : 502;
    res.status(status).json({ok: false, code, message});
  }
});

export default router;
