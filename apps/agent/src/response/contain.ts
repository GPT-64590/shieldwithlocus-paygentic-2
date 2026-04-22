import type { LocusDeployment, LocusEndpoints } from '@shield/locus-client';
import { writeAudit } from './audit.js';

export type ContainOutcome = 'rolled_back' | 'paused_no_target' | 'failed';

export interface ContainResult {
  outcome: ContainOutcome;
  rollbackDeploymentId?: string;
  errorMessage?: string;
}

/** Pick the most recent deployment before `currentId` that is healthy AND has an imageUri. */
export function pickRollbackTarget(
  deployments: LocusDeployment[],
  currentId: string,
): string | null {
  const sortedByRecency = [...deployments]; // Locus returns newest-first per spec
  let seenCurrent = false;
  for (const d of sortedByRecency) {
    if (!seenCurrent) {
      if (d.id === currentId) seenCurrent = true;
      continue;
    }
    if (d.status === 'healthy' && d.imageUri) return d.id;
  }
  return null;
}

export async function containService(args: {
  endpoints: LocusEndpoints;
  incidentId: string;
  serviceId: string;
  locusServiceId: string;
  currentDeploymentId: string;
}): Promise<ContainResult> {
  // Step 1 — scale to zero (fast, reversible, always safe)
  try {
    await args.endpoints.scaleToZero(args.locusServiceId);
    await writeAudit({
      incidentId: args.incidentId,
      serviceId: args.serviceId,
      actionKind: 'scale_to_zero',
      actorKind: 'agent',
      payload: { locusServiceId: args.locusServiceId },
      statusCode: 200,
    });
  } catch (err) {
    await writeAudit({
      incidentId: args.incidentId,
      serviceId: args.serviceId,
      actionKind: 'scale_to_zero',
      actorKind: 'agent',
      errorMessage: (err as Error).message,
    });
    return { outcome: 'failed', errorMessage: (err as Error).message };
  }

  // Step 2 — pick a rollback target
  const { deployments } = await args.endpoints.listDeployments(args.locusServiceId);
  const target = pickRollbackTarget(deployments, args.currentDeploymentId);

  if (!target) {
    await writeAudit({
      incidentId: args.incidentId,
      serviceId: args.serviceId,
      actionKind: 'rollback',
      actorKind: 'agent',
      payload: { reason: 'no clean rollback target' },
    });
    return { outcome: 'paused_no_target' };
  }

  // Step 3 — rollback
  try {
    const result = await args.endpoints.rollback(target, 'shieldwithlocus: HIGH-severity containment');
    await writeAudit({
      incidentId: args.incidentId,
      serviceId: args.serviceId,
      actionKind: 'rollback',
      actorKind: 'agent',
      payload: { targetDeploymentId: target },
      response: { newDeploymentId: result.id, status: result.status },
      statusCode: 200,
    });
    return { outcome: 'rolled_back', rollbackDeploymentId: result.id };
  } catch (err) {
    await writeAudit({
      incidentId: args.incidentId,
      serviceId: args.serviceId,
      actionKind: 'rollback',
      actorKind: 'agent',
      errorMessage: (err as Error).message,
    });
    return { outcome: 'paused_no_target', errorMessage: (err as Error).message };
  }
}
