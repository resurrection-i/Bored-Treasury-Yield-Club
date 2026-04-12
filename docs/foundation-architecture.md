# Frontend Foundation Architecture (Vite Track)

## Objective
- Keep `Vite + React` runtime.
- Use `wagmi + viem` as the wallet/web3 foundation.
- Keep LI.FI integration in `backend-proxy-first` mode.

## Current Layering
- `src/app/providers`
  - app-level provider wiring (wagmi config).
- `src/features/lifi`
  - feature-facing hooks and model types for LI.FI.
- `src/services/lifi`
  - service adapter entry for LI.FI client access.
- `src/lib/lifi`
  - legacy implementation layer, still used behind feature/service wrappers.
- `src/lib/wallet`
  - wallet context built on top of wagmi hooks.

## Wallet Foundation
- Runtime is now based on wagmi:
  - `WagmiProvider` is mounted in app root.
  - `useWallet` exposes stable app-facing API:
    - `connect`, `disconnect`, `refresh`
    - `address`, `chainId`, `chainName`, `nativeBalance`
    - `isConnected`, `isConnecting`, `isDisconnecting`
- Top navigation account panel keeps previous UX but uses wagmi-backed state.

## LI.FI Foundation
- Pages should import LI.FI from:
  - `@/features/lifi/api/hooks`
  - `@/features/lifi/model/types`
- Direct usage of `@/lib/lifi/*` should be treated as internal/legacy.

## Validation
- Local checks:
  - `npm run lint`
  - `npm run build`
- Deployment:
  - `npx wrangler pages deploy dist --project-name lifi-jese1357-frontend`
