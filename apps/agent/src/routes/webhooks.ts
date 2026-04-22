import { Hono } from 'hono';
import { eq } from 'drizzle-orm';
import { decrypt } from '@shield/shared';
import { verifyWebhookSignature, LocusClient, LocusEndpoints } from '@shield/locus-client';
import { webhooks as webhooksTable, workspaces } from '../../../../db/schema.js';
import { db } from '../db.js';
import { env } from '../env.js';
import { loadBuiltin, matchLine } from '../detection/matcher.js';

export const webhooksRoute = new Hono();

webhooksRoute.post('/api/webhooks/deployment', async (c) => {
  const rawBody = await c.req.text();
  const signature = c.req.header('x-locus-signature');
  if (!signature) return c.json({ error: 'missing signature' }, 400);

  // Find the webhook by projectId in the body; we need the secret to verify
  let parsed: any;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return c.json({ error: 'invalid json' }, 400);
  }
  const projectId = parsed.projectId;
  if (!projectId) return c.json({ error: 'missing projectId' }, 400);

  const [hook] = await db
    .select()
    .from(webhooksTable)
    .where(eq(webhooksTable.locusProjectId, projectId));
  if (!hook) return c.json({ error: 'unknown webhook' }, 404);

  const secret = decrypt(hook.secretEncrypted, env.ENCRYPTION_KEY);
  if (!verifyWebhookSignature(rawBody, signature, secret)) {
    return c.json({ error: 'bad signature' }, 401);
  }

  // Only act on deployment.log phase=building for secret-scan purposes
  if (parsed.event !== 'deployment.log' || parsed.phase !== 'building') {
    return c.json({ ok: true });
  }

  const { patterns, compiled } = loadBuiltin();
  const secretPatterns = patterns.filter((p) => p.category === 'secret_exposure');

  for (const log of parsed.logs ?? []) {
    const hits = matchLine(log.message, compiled, secretPatterns);
    if (hits.length === 0) continue;

    // Secret detected during build — cancel the deployment
    const [ws] = await db.select().from(workspaces).where(eq(workspaces.id, hook.workspaceId));
    if (!ws) return c.json({ error: 'workspace missing' }, 500);
    const client = new LocusClient({
      baseUrl: env.LOCUS_API_BASE,
      getToken: async () => decrypt(ws.jwtEncrypted, env.ENCRYPTION_KEY),
    });
    const endpoints = new LocusEndpoints(client);
    await endpoints.cancelDeployment(parsed.deploymentId);

    // TODO: write incident row here in Phase 3 when incident.open handles build-phase sources
    console.log(`[pre-deploy-scan] secret detected in build of ${parsed.deploymentId}; cancelled`);
    return c.json({ cancelled: true });
  }

  return c.json({ ok: true });
});
