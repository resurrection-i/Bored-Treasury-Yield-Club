const envBaseUrl = (import.meta.env.VITE_LIFI_BASE_URL as string | undefined)?.replace(/\/$/, '');

export const LIFI_BASE_URL = envBaseUrl || (import.meta.env.DEV ? '/api/lifi' : 'https://li.quest/v1');
export const LIFI_REQUEST_TIMEOUT_MS = 20_000;
