export const DEFAULT_DEMO_ADDRESS = '0x552008c0f6870c2f77e5cC1d2eb9bdff03e30Ea0';
export const DEFAULT_CHAIN_IDS = [1, 42161, 10];
export const TREASURY_SAFE_ADDRESS =
  (import.meta.env.VITE_SAFE_ADDRESS as string | undefined)?.trim() || '0x38F457Fa14900127360038a46Faf4F8C1DBc9557';
