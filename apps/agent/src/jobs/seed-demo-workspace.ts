import { eq } from 'drizzle-orm';
import { encrypt, decrypt } from '@shield/shared';
import {
  LocusClient,
  LocusEndpoints,
  exchangeKeyForJwt,
  whoami,
} from '@shield/locus-client';
import { services, users, workspaces } from '../../../../db/schema.js';
import { db } from '../db.js';
import { env } from '../env.js';
import { orchestratorManager } from '../monitoring/manager.js';

const DEMO_EMAIL = 'demo@shieldwithlocus.local';

/**
 * If SHIELD_DEMO_CLAW_KEY is set, connect the public demo account to the
 * operator's Locus workspace so visitors signing in with "Use demo account"
 * immediately see live log streams + fire working attack simulations.
 *
 * Without this seed, the demo account has no `workspaces` row → agent has no
 * orchestrator → attacks against demo-vulnerable produce no visible logs or
 * incidents in the demo user's dashboard. The attack still runs, but silently.
 *
 * Idempotent: refreshes the stored JWT on every boot (they expire in 30 days)
 * and re-runs service sync so orphaned services get reconciled.
 */
export async function seedDemoWorkspace(): Promise<void> {
  const clawKey = env.SHIELD_DEMO_CLAW_KEY;
  if (!clawKey) {
    console.log('[seed] SHIELD_DEMO_CLAW_KEY not set — demo account will have no services');
    return;
  }

  const [demoUser] = await db.select().from(users).where(eq(users.email, DEMO_EMAIL));
  if (!demoUser) {
    console.warn('[seed] demo user not found — cannot seed workspace');
    return;
  }

  let token: string;
  let expiresAt: string | undefined;
  try {
    const exchange = await exchangeKeyForJwt(env.LOCUS_API_BASE, clawKey);
    token = exchange.token;
    expiresAt = exchange.expiresAt;
  } catch (err) {
    console.warn('[seed] claw→JWT exchange failed:', (err as Error).message);
    return;
  }

  let who: { workspaceId: string; email: string };
  try {
    who = await whoami(env.LOCUS_API_BASE, token);
  } catch (err) {
    console.warn('[seed] whoami failed:', (err as Error).message);
    return;
  }

  const apiKeyEncrypted = encrypt(clawKey, env.ENCRYPTION_KEY);
  const jwtEncrypted = encrypt(token, env.ENCRYPTION_KEY);
  const jwtExpiresAt = expiresAt
    ? new Date(expiresAt)
    : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  const existing = await db.select().from(workspaces).where(eq(workspaces.userId, demoUser.id));
  let workspaceId: string;

  if (existing[0]) {
    await db
      .update(workspaces)
      .set({
        apiKeyEncrypted,
        jwtEncrypted,
        jwtExpiresAt,
        locusWorkspaceId: who.workspaceId,
        locusEmail: who.email,
        needsReauth: false,
      })
      .where(eq(workspaces.id, existing[0].id));
    workspaceId = existing[0].id;
    console.log(`[seed] demo workspace refreshed: ${workspaceId} → ${who.workspaceId}`);
  } else {
    const [row] = await db
      .insert(workspaces)
      .values({
        userId: demoUser.id,
        locusWorkspaceId: who.workspaceId,
        locusEmail: who.email,
        apiKeyEncrypted,
        jwtEncrypted,
        jwtExpiresAt,
      })
      .returning({ id: workspaces.id });
    workspaceId = row!.id;
    console.log(`[seed] demo workspace created: ${workspaceId} → ${who.workspaceId}`);
  }

  // Seed the explicitly configured demo services. Locus has no workspace-wide
  // list endpoint, so we enumerate via SHIELD_DEMO_SERVICE_IDS and GET each.
  const idList = (env.SHIELD_DEMO_SERVICE_IDS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (idList.length === 0) {
    console.warn(
      '[seed] SHIELD_DEMO_SERVICE_IDS not set — demo workspace has no services to monitor',
    );
    return;
  }

  const jwtForApi = decrypt(
    (await db.select().from(workspaces).where(eq(workspaces.id, workspaceId)))[0]!
      .jwtEncrypted,
    env.ENCRYPTION_KEY,
  );
  const client = new LocusClient({
    baseUrl: env.LOCUS_API_BASE,
    getToken: async () => jwtForApi,
  });
  const endpoints = new LocusEndpoints(client);

  const existingSvcRows = await db
    .select()
    .from(services)
    .where(eq(services.workspaceId, workspaceId));
  const existingByLocusId = new Map(existingSvcRows.map((s) => [s.locusServiceId, s]));

  let upserted = 0;
  for (const locusId of idList) {
    try {
      const svc = await endpoints.getService(locusId);
      const match = existingByLocusId.get(locusId);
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
        }
      } else {
        await db.insert(services).values({
          workspaceId,
          locusServiceId: locusId,
          locusProjectId: svc.projectId,
          locusEnvironmentId: svc.environmentId,
          name: svc.name,
          serviceUrl: svc.url,
          autonomy: 'observe',
          monitoring: true,
        });
      }
      upserted++;
    } catch (err) {
      console.warn(
        `[seed] failed to upsert service ${locusId}:`,
        (err as Error).message,
      );
    }
  }

  console.log(`[seed] demo services: ${upserted}/${idList.length} upserted`);

  // Restart orchestrator so it subscribes to the new services
  orchestratorManager
    .restart(workspaceId)
    .catch((err) =>
      console.error(`[seed] orchestrator restart failed:`, (err as Error).message),
    );
}
