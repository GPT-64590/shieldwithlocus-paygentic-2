import { Hono } from 'hono';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { decrypt } from '@shield/shared';
import { LocusClient, LocusEndpoints } from '@shield/locus-client';
import { incidents, services, workspaces } from '../../../../db/schema.js';
import { db } from '../db.js';
import { env } from '../env.js';
import { containService } from '../response/contain.js';
import { writeAudit } from '../response/audit.js';
import { publishEvent } from './stream.js';

export const actionsRoute = new Hono();

const KindSchema = z.enum(['contain', 'scale_to_zero', 'rollback', 'restart']);

/**
 * Operator-initiated response actions. Kind options:
 *   - contain        — scale-to-zero + rollback (combo; the "Contain now" button)
 *   - scale_to_zero  — park the container, no rollback
 *   - rollback       — rollback to last healthy deployment only
 *   - restart        — restart the service (no code change)
 *
 * All actions write an audit_log row with actorKind='user'. Contain + scale + rollback
 * flip the incident status to 'contained'. Restart leaves status alone.
 */
actionsRoute.post('/api/incidents/:id/actions/:kind', async (c) => {
  const incidentId = c.req.param('id');
  const kindParse = KindSchema.safeParse(c.req.param('kind'));
  if (!kindParse.success) {
    return c.json({ error: 'unknown action kind' }, 400);
  }
  const kind = kindParse.data;

  // Resolve incident → service → workspace → JWT
  const [incident] = await db.select().from(incidents).where(eq(incidents.id, incidentId));
  if (!incident) return c.json({ error: 'incident not found' }, 404);

  const [svc] = await db.select().from(services).where(eq(services.id, incident.serviceId));
  if (!svc) return c.json({ error: 'service not found for incident' }, 404);

  const [ws] = await db.select().from(workspaces).where(eq(workspaces.id, svc.workspaceId));
  if (!ws) return c.json({ error: 'workspace not found for service' }, 404);

  const jwt = decrypt(ws.jwtEncrypted, env.ENCRYPTION_KEY);
  const client = new LocusClient({ baseUrl: env.LOCUS_API_BASE, getToken: async () => jwt });
  const endpoints = new LocusEndpoints(client);

  try {
    if (kind === 'contain') {
      // scale-to-zero + rollback combo
      const { deployments } = await endpoints.listDeployments(svc.locusServiceId).catch(() => ({ deployments: [] as { id: string }[] }));
      const currentDeploymentId = deployments[0]?.id ?? '';
      const result = await containService({
        endpoints,
        incidentId,
        serviceId: svc.id,
        locusServiceId: svc.locusServiceId,
        currentDeploymentId,
      });
      if (result.outcome === 'failed') {
        return c.json({ ok: false, outcome: result.outcome, error: result.errorMessage }, 502);
      }
      await markContained(incidentId);
      publishEvent({ type: 'incident_updated', incidentId });
      return c.json({ ok: true, outcome: result.outcome, rollbackDeploymentId: result.rollbackDeploymentId });
    }

    if (kind === 'scale_to_zero') {
      await endpoints.scaleToZero(svc.locusServiceId);
      await writeAudit({
        incidentId,
        serviceId: svc.id,
        actionKind: 'scale_to_zero',
        actorKind: 'user',
        payload: { locusServiceId: svc.locusServiceId },
        statusCode: 200,
      });
      await markContained(incidentId);
      publishEvent({ type: 'incident_updated', incidentId });
      return c.json({ ok: true });
    }

    if (kind === 'rollback') {
      const { deployments } = await endpoints.listDeployments(svc.locusServiceId);
      // Pick the first healthy deployment with an imageUri that isn't the current one.
      const current = deployments[0];
      const target = deployments.find(
        (d) => d.id !== current?.id && d.status === 'healthy' && d.imageUri,
      );
      if (!target) {
        await writeAudit({
          incidentId,
          serviceId: svc.id,
          actionKind: 'rollback',
          actorKind: 'user',
          payload: { reason: 'no clean rollback target' },
        });
        return c.json({ ok: false, outcome: 'no_rollback_target' }, 409);
      }
      const result = await endpoints.rollback(
        target.id,
        'shieldwithlocus: operator-initiated containment',
      );
      await writeAudit({
        incidentId,
        serviceId: svc.id,
        actionKind: 'rollback',
        actorKind: 'user',
        payload: { targetDeploymentId: target.id },
        response: { newDeploymentId: result.id, status: result.status },
        statusCode: 200,
      });
      await markContained(incidentId);
      publishEvent({ type: 'incident_updated', incidentId });
      return c.json({ ok: true, rollbackDeploymentId: result.id });
    }

    if (kind === 'restart') {
      await endpoints.restartService(svc.locusServiceId);
      await writeAudit({
        incidentId,
        serviceId: svc.id,
        actionKind: 'restart',
        actorKind: 'user',
        payload: { locusServiceId: svc.locusServiceId },
        statusCode: 200,
      });
      publishEvent({ type: 'incident_updated', incidentId });
      return c.json({ ok: true });
    }

    return c.json({ error: 'unhandled kind' }, 400);
  } catch (err) {
    const message = (err as Error).message;
    await writeAudit({
      incidentId,
      serviceId: svc.id,
      actionKind: kind === 'contain' ? 'scale_to_zero' : kind,
      actorKind: 'user',
      errorMessage: message,
    });
    return c.json({ ok: false, error: message }, 502);
  }
});

async function markContained(incidentId: string): Promise<void> {
  await db
    .update(incidents)
    .set({ status: 'contained' })
    .where(eq(incidents.id, incidentId));
}
