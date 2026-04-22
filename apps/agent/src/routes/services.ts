import { Hono } from 'hono';
import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { AUTONOMY, decrypt } from '@shield/shared';
import { LocusClient, LocusEndpoints } from '@shield/locus-client';
import { services, workspaces } from '../../../../db/schema.js';
import { db } from '../db.js';
import { env } from '../env.js';
import { orchestratorManager } from '../monitoring/manager.js';

export const servicesRoute = new Hono();

servicesRoute.get('/api/services', async (c) => {
  const rows = await db.select().from(services).orderBy(desc(services.createdAt));
  return c.json({ services: rows });
});

const AutonomyPatchSchema = z.object({ autonomy: z.enum(AUTONOMY) });

servicesRoute.patch('/api/services/:id/autonomy', async (c) => {
  const id = c.req.param('id');
  const parsed = AutonomyPatchSchema.safeParse(await c.req.json());
  if (!parsed.success) return c.json({ error: 'invalid autonomy' }, 400);
  await db.update(services).set({ autonomy: parsed.data.autonomy }).where(eq(services.id, id));
  return c.json({ ok: true });
});

const SyncBody = z.object({ workspaceId: z.string().uuid() });

/**
 * Pull latest Locus services for a workspace, upsert into DB, restart orchestrator.
 * Extracted so boot-time seed can reuse the same path as the HTTP route.
 */
export async function syncServicesForWorkspace(
  workspaceId: string,
): Promise<{ ok: boolean; locusCount: number; created: number; updated: number; error?: string }> {
  const [ws] = await db.select().from(workspaces).where(eq(workspaces.id, workspaceId));
  if (!ws) return { ok: false, locusCount: 0, created: 0, updated: 0, error: 'workspace not found' };

  const jwt = decrypt(ws.jwtEncrypted, env.ENCRYPTION_KEY);
  const client = new LocusClient({ baseUrl: env.LOCUS_API_BASE, getToken: async () => jwt });
  const endpoints = new LocusEndpoints(client);

  // Locus requires scoping service listing by project. Iterate all projects
  // in this workspace and collect services from each.
  type FullSvc = {
    id: string;
    name: string;
    projectId: string;
    environmentId: string;
    url: string;
  };
  const locusServices: FullSvc[] = [];
  try {
    const { projects } = await endpoints.listProjects();
    for (const project of projects) {
      try {
        const { services: svcList } = await endpoints.listServices(project.id);
        for (const s of svcList) {
          locusServices.push({
            id: s.id,
            name: s.name,
            projectId: s.projectId,
            environmentId: s.environmentId,
            url: s.url,
          });
        }
      } catch (err) {
        console.warn(
          `[sync] listServices(${project.id}) failed:`,
          (err as Error).message,
        );
      }
    }
  } catch (err) {
    return {
      ok: false,
      locusCount: 0,
      created: 0,
      updated: 0,
      error: `locus listProjects failed: ${(err as Error).message}`,
    };
  }

  const existing = await db.select().from(services).where(eq(services.workspaceId, workspaceId));
  const existingByLocusId = new Map(existing.map((s) => [s.locusServiceId, s]));

  let created = 0;
  let updated = 0;

  for (const svc of locusServices) {
    const match = existingByLocusId.get(svc.id);
    if (match) {
      if (match.name !== svc.name || !match.monitoring) {
        await db
          .update(services)
          .set({
            name: svc.name,
            serviceUrl: svc.url,
            locusProjectId: svc.projectId,
            locusEnvironmentId: svc.environmentId,
            monitoring: true,
          })
          .where(eq(services.id, match.id));
        updated++;
      }
    } else {
      await db.insert(services).values({
        workspaceId,
        locusServiceId: svc.id,
        locusProjectId: svc.projectId,
        locusEnvironmentId: svc.environmentId,
        name: svc.name,
        serviceUrl: svc.url,
        autonomy: 'observe',
        monitoring: true,
      });
      created++;
    }
  }

  orchestratorManager.restart(workspaceId).catch((err) =>
    console.error(`[sync] restart ${workspaceId} failed:`, err),
  );

  return { ok: true, locusCount: locusServices.length, created, updated };
}

/**
 * HTTP wrapper — takes {workspaceId} in body, calls the helper, returns result.
 */
servicesRoute.post('/api/services/sync', async (c) => {
  const parsed = SyncBody.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ error: 'invalid workspaceId' }, 400);
  const result = await syncServicesForWorkspace(parsed.data.workspaceId);
  if (!result.ok) {
    const status = result.error === 'workspace not found' ? 404 : 502;
    return c.json(result, status);
  }
  return c.json(result);
});
