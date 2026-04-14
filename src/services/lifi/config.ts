const envBaseUrl = (import.meta.env.VITE_LIFI_BASE_URL as string | undefined)?.replace(/\/$/, '');
const envApiBaseUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '');

export const LIFI_BASE_URL = envBaseUrl || (import.meta.env.DEV ? '/api/lifi' : 'https://li.quest/v1');

function resolveApiBaseUrl() {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    const isLocalHost = host === 'localhost' || host === '127.0.0.1';

    if (!isLocalHost) {
      return '/api';
    }
  }

  return envApiBaseUrl || (import.meta.env.DEV ? 'http://localhost:8787/api' : '/api');
}

export const API_BASE_URL = resolveApiBaseUrl();
export const LIFI_REQUEST_TIMEOUT_MS = 20_000;
