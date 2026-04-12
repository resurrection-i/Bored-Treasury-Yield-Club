# Reference Alignment Checklist

## Purpose
This note records how the current project aligns with the two reference projects requested by the team:
- LI.FI examples
- Scaffold-ETH 2

## 1) Scaffold-ETH 2 Alignment (Engineering Base)
- Web3 provider centralized at `src/app/providers/web3.ts` using `wagmi + viem`.
- Wallet state and actions encapsulated in `src/lib/wallet/useWallet.tsx`.
- Domain split applied:
  - feature layer: `src/features/lifi/*`
  - service layer: `src/services/lifi/*`
- Legacy LI.FI implementation under `src/lib/lifi/*` removed.

## 2) LI.FI examples Alignment (Route/API Layer)
- Core LI.FI endpoints available in one client:
  - `chains`, `tokens`, `tools`, `connections`, `quote`, `routes`, `status`
- Shared error normalization (`LifiError`) and retryable-state hints.
- Request timeout and rate-limit metadata handling in client.
- Feature hooks expose page-level query/mutation access via React Query.

## 3) Current Boundary (Intentional)
- Current implementation is backend-proxy-first and light REST integration.
- It does not yet include full LI.FI SDK execution orchestration or advanced transaction execution pipeline.
- This boundary is intentional for fast prototype iteration and teammate handoff.

## 4) Validation Snapshot
- `npm run lint` passed
- `npm run build` passed
- Cloudflare Pages production deployment refreshed
