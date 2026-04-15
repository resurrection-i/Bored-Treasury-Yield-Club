import type {AutomationTrigger, SafePayload} from '@/features/lifi/model/types';

export const GOVERNANCE_BRIDGE_STORAGE_KEY = 'treasury-governance-bridge';
export const LAST_AUTOMATION_STORAGE_KEY = 'treasury-automation-result';

export interface GovernanceBridgeRecord {
  proposalId?: string;
  proposalIpfs?: string;
  proposalTitle: string;
  proposalSpace?: string;
  proposer?: string;
  createdAt: string;
  status: 'submitted' | 'passed';
  safePayload: SafePayload;
  trigger: AutomationTrigger;
  approvalRule?: {
    totalVoters: number;
    requiredForVotes: number;
  };
}

export interface StoredAutomationResult {
  address?: string;
  snapshotProposalId?: string;
  proposal?: {
    safeAddress?: string;
    safeTxHash?: string;
  };
  trigger?: AutomationTrigger | null;
  createdAt?: string;
}

export function readGovernanceBridgeRecord() {
  const raw = window.localStorage.getItem(GOVERNANCE_BRIDGE_STORAGE_KEY);
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as GovernanceBridgeRecord;
  } catch {
    window.localStorage.removeItem(GOVERNANCE_BRIDGE_STORAGE_KEY);
    return null;
  }
}

export function writeGovernanceBridgeRecord(record: GovernanceBridgeRecord) {
  window.localStorage.setItem(GOVERNANCE_BRIDGE_STORAGE_KEY, JSON.stringify(record));
}

export function markGovernanceBridgePassed() {
  const record = readGovernanceBridgeRecord();
  if (!record) {
    return null;
  }

  const next = {
    ...record,
    status: 'passed' as const,
  };
  writeGovernanceBridgeRecord(next);
  return next;
}

export function readLastAutomationResult() {
  const raw = window.localStorage.getItem(LAST_AUTOMATION_STORAGE_KEY);
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as StoredAutomationResult;
  } catch {
    window.localStorage.removeItem(LAST_AUTOMATION_STORAGE_KEY);
    return null;
  }
}

export function writeLastAutomationResult(record: StoredAutomationResult) {
  window.localStorage.setItem(LAST_AUTOMATION_STORAGE_KEY, JSON.stringify(record));
}

export function clearLastAutomationResult() {
  window.localStorage.removeItem(LAST_AUTOMATION_STORAGE_KEY);
}
