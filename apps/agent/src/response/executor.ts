import type { ActionKind, Autonomy, Severity } from '@shield/shared';

/**
 * Map (autonomy, severity) → ordered list of actions. Pure function; no side effects.
 * Actions are executed left-to-right by runActions().
 */
export function planActions(autonomy: Autonomy, severity: Severity): ActionKind[] {
  // EXPOSURE is special-cased — secret is already logged; destructive response doesn't help
  if (severity === 'EXPOSURE') {
    return ['alert', 'forensic_capture', 'secret_rotation_marked'];
  }

  // OBSERVE — never touches the service
  if (autonomy === 'observe') {
    return ['alert', 'forensic_capture', 'breadth_search'];
  }

  const base: ActionKind[] = ['alert', 'forensic_capture', 'breadth_search'];

  // Decide containment vs info-only based on severity
  if (severity === 'HIGH' || severity === 'CRITICAL') {
    base.push('scale_to_zero');
    base.push('rollback');
  }

  if (autonomy === 'recover' && severity === 'CRITICAL') {
    base.push('rebuild');
  }

  if (autonomy === 'paranoid' && (severity === 'HIGH' || severity === 'CRITICAL')) {
    base.push('autodeploy_disable');
    if (severity === 'CRITICAL') base.push('rebuild');
  }

  return base;
}

import type { LocusEndpoints } from '@shield/locus-client';
import type { MatchHit } from '../detection/matcher.js';
import { containService } from './contain.js';
import { captureForensics } from './forensics.js';
import { writeAudit } from './audit.js';
import { createApproval } from './approvals.js';

export interface RunActionsArgs {
  endpoints: LocusEndpoints;
  incidentId: string;
  serviceId: string;
  locusServiceId: string;
  currentDeploymentId: string;
  hits: MatchHit[];
  actions: ActionKind[];
}

/** Execute the planned actions. Non-destructive actions run first; destructive ones gated. */
export async function runActions(args: RunActionsArgs): Promise<void> {
  for (const action of args.actions) {
    switch (action) {
      case 'alert':
        await writeAudit({
          incidentId: args.incidentId,
          serviceId: args.serviceId,
          actionKind: 'alert',
          actorKind: 'agent',
        });
        break;
      case 'forensic_capture':
      case 'breadth_search': {
        const ioc = args.hits[0]?.id ?? '';
        if (!ioc) break;
        await captureForensics({
          endpoints: args.endpoints,
          incidentId: args.incidentId,
          serviceId: args.serviceId,
          locusServiceId: args.locusServiceId,
          ioc,
        });
        break;
      }
      case 'scale_to_zero':
      case 'rollback':
        await containService({
          endpoints: args.endpoints,
          incidentId: args.incidentId,
          serviceId: args.serviceId,
          locusServiceId: args.locusServiceId,
          currentDeploymentId: args.currentDeploymentId,
        });
        break;
      case 'rebuild':
        // Gate behind approval — never auto-execute
        await createApproval({
          incidentId: args.incidentId,
          kind: 'rebuild',
          payload: { locusServiceId: args.locusServiceId },
        });
        break;
      case 'autodeploy_disable':
        try {
          await args.endpoints.setAutoDeploy(args.locusServiceId, false);
          await writeAudit({
            incidentId: args.incidentId,
            serviceId: args.serviceId,
            actionKind: 'autodeploy_disable',
            actorKind: 'agent',
            payload: { value: false },
            statusCode: 200,
          });
        } catch (err) {
          await writeAudit({
            incidentId: args.incidentId,
            serviceId: args.serviceId,
            actionKind: 'autodeploy_disable',
            actorKind: 'agent',
            errorMessage: (err as Error).message,
          });
        }
        break;
      case 'secret_rotation_marked':
        await createApproval({
          incidentId: args.incidentId,
          kind: 'secret_rotation',
          payload: { note: 'Secret detected in logs — rotate immediately' },
        });
        break;
    }
  }
}
