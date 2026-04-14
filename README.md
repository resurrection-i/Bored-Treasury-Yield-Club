# LI.FI Hackathon Frontend + Fullstack-B API

This repository includes:
- Frontend prototype framework (React + Vite)
- Fullstack-B middleware API (Express) for LI.FI proxy and Snapshot proposal flow

## 1. Quick Start

Requirements:
- Node.js 18+

Install:
```bash
npm install
```

Run frontend:
```bash
npm run dev
```

Run backend API:
```bash
npm run dev:api
```

Default URLs:
- Frontend: `http://localhost:3000`
- Backend: `http://localhost:8787`

## 2. Environment Variables

Copy `.env.example` to `.env.local`.

Frontend:
- `VITE_LIFI_BASE_URL` (optional, can be `/api/lifi` in dev)
- `VITE_API_BASE_URL` (default `http://localhost:8787`)

Backend (LI.FI proxy):
- `API_PORT`
- `LIFI_BASE_URL`
- `LIFI_TIMEOUT_MS`

Backend (Snapshot):
- `SNAPSHOT_HUB_URL`
- `SNAPSHOT_SPACE`
- `SNAPSHOT_PRIVATE_KEY`
- `SNAPSHOT_CHAIN_ID`
- `SAFE_ADDRESS`
- `OSNAP_PLUGIN_NAME`
- `SNAPSHOT_APP_NAME`

## 3. Fullstack-B API Endpoints

LI.FI:
- `GET /api/lifi/chains`
- `GET /api/lifi/tokens`
- `GET /api/lifi/tools`
- `GET /api/lifi/connections`
- `GET /api/lifi/quote`
- `GET /api/lifi/status`
- `POST /api/lifi/advanced/routes`

Snapshot:
- `GET /api/snapshot/health`
- `POST /api/snapshot/proposals/preview`
- `POST /api/snapshot/proposals/create`

Health:
- `GET /api/health`

## 4. Strategy Page Flow

Current flow:
1. Run LI.FI actions: `Find Best Yield` and `Optimize All Assets`
2. Click `Generate Payload`
3. Click `Submit Snapshot`

The page shows generated payload and submission result.

## 5. Docs

- `docs/fullstack-b-handoff.md`
- `docs/foundation-architecture.md`
- `docs/reference-alignment.md`

## 6. One-Command Startup

```bash
npm run dev:all
```

Optional custom ports (PowerShell):

```powershell
$env:WEB_PORT="3010"; $env:API_PORT="8790"; npm run dev:all
```

## 7. Delivery Domain

- Primary domain: `https://lifi.jese1357.xyz`
- Pages preview: `https://499abea8.lifi-jese1357-frontend.pages.dev`

Notes:
- Local dev supports hot reload.
- Remote domain does not auto-sync local edits.
- Publish changes manually:

```bash
npm run build
npx wrangler pages deploy dist --project-name lifi-jese1357-frontend --branch main --commit-dirty=true
```
## 8. Onchain Execution Toolkit

This repository now also includes the Fullstack-A chain execution layer under `onchain/`.

Useful commands:
```bash
npm run quote
npm run safe:propose
npm run safe:execute -- <safeTxHash>
npm run demo:onchain
npm run check:onchain
npm run build:onchain
```

Supporting docs:
- `docs/onchain/module-a-delivery.md`
- `docs/onchain/osnap-uma-runbook.md`

Notes:
- These scripts use root-level environment variables from `.env`.
- The frontend/API app can continue using `.env.local` if desired, but the onchain scripts expect Safe and LI.FI execution values to be available in `.env`.
