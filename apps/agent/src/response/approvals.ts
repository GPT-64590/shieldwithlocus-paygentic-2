import { eq } from 'drizzle-orm';
import { approvals } from '../../../../db/schema.js';
import type { ApprovalKind } from '@shield/shared';
import { db } from '../db.js';

const APPROVAL_EXPIRY_MS = 15 * 60 * 1000;

export async function createApproval(args: {
  incidentId: string;
  kind: ApprovalKind;
  payload: Record<string, unknown>;
}): Promise<{ id: string }> {
  const expiresAt = new Date(Date.now() + APPROVAL_EXPIRY_MS);
  const [row] = await db
    .insert(approvals)
    .values({
      incidentId: args.incidentId,
      kind: args.kind,
      payload: args.payload,
      expiresAt,
    })
    .returning({ id: approvals.id });
  return { id: row!.id };
}

export async function applyApproval(id: string, actedBy: string): Promise<void> {
  await db
    .update(approvals)
    .set({ status: 'applied', actedAt: new Date(), actedBy })
    .where(eq(approvals.id, id));
}

export async function rejectApproval(id: string, actedBy: string): Promise<void> {
  await db
    .update(approvals)
    .set({ status: 'rejected', actedAt: new Date(), actedBy })
    .where(eq(approvals.id, id));
}
