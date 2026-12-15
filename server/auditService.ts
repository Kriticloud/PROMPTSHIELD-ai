import crypto from 'crypto';
import type { AuditEvent } from '../src/shared/security.ts';
import { sanitizeForLog } from './redaction.ts';
import { store, type PromptShieldStore } from './store.ts';

export interface RecordAuditParams {
  actor?: string;
  action: string;
  resourceType: AuditEvent['resourceType'];
  resourceId: string;
  outcome: AuditEvent['outcome'];
  summary: string;
}

export function recordAuditEvent(
  params: RecordAuditParams,
  targetStore: PromptShieldStore = store,
): AuditEvent {
  const event: AuditEvent = {
    id: `AUD-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    timestamp: new Date().toISOString(),
    actor: sanitizeForLog(params.actor || 'gateway-client', 48),
    action: params.action,
    resourceType: params.resourceType,
    resourceId: sanitizeForLog(params.resourceId, 64),
    outcome: params.outcome,
    summary: sanitizeForLog(params.summary, 220),
  };
  return targetStore.addAuditEvent(event);
}
