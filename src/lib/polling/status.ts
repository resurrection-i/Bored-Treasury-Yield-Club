import {lifiApi} from '@/services/lifi/client';
import type {StatusQuery, StatusResponse} from '@/features/lifi/model/types';

export function getStatusRefetchInterval(status?: StatusResponse['status']) {
  if (status === 'PENDING' || status === 'NOT_FOUND') {
    return 10_000;
  }

  return false;
}

export async function pollTransferStatus(params: StatusQuery, maxAttempts = 30) {
  let attempt = 0;

  while (attempt < maxAttempts) {
    const response = await lifiApi.getStatus(params);
    const currentStatus = response.data.status;

    if (currentStatus === 'DONE' || currentStatus === 'FAILED' || currentStatus === 'INVALID') {
      return response;
    }

    const delay = attempt < 5 ? 3_000 : attempt < 15 ? 8_000 : 15_000;
    await new Promise((resolve) => window.setTimeout(resolve, delay));
    attempt += 1;
  }

  return lifiApi.getStatus(params);
}
