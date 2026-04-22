import { auditLog } from '../../../../db/schema.js';
import type { ActionKind } from '@shield/shared';
import { db } from '../db.js';

export async function writeAudit(args: {
  incidentId?: string;
  serviceId?: string;
  actionKind: ActionKind;
  actorKind: 'agent' | 'user';
  actorId?: string;
  payload?: Record<string, unknown>;
  response?: Record<string, unknown>;
  statusCode?: number;
  errorMessage?: string;
}): Promise<void> {
  await db.insert(auditLog).values({
    incidentId: args.incidentId,
    serviceId: args.serviceId,
    actionKind: args.actionKind,
    actorKind: args.actorKind,
    actorId: args.actorId ?? 'agent',
    payload: args.payload,
    response: args.response,
    statusCode: args.statusCode,
    errorMessage: args.errorMessage,
  }).onConflictDoNothing(); // unique(incidentId, actionKind) enforces idempotency
}
