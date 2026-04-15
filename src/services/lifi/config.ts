const envBaseUrl = (import.meta.env.VITE_LIFI_BASE_URL as string | undefined)?.replace(/\/$/, '');
const envEarnBaseUrl = (import.meta.env.VITE_EARN_BASE_URL as string | undefined)?.replace(/\/$/, '');
const envApiBaseUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '');

function resolveLifiBaseUrl() {
  if (envBaseUrl) {
    return envBaseUrl;
  }

  return '/api/lifi';
}

function resolveEarnBaseUrl() {
  if (envEarnBaseUrl) {
    return envEarnBaseUrl;
  }

  return '/api/earn';
}

export const LIFI_BASE_URL = resolveLifiBaseUrl();
export const EARN_BASE_URL = resolveEarnBaseUrl();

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
