import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { env } from './env.js';
import { healthRoute } from './routes/health.js';
import { servicesRoute } from './routes/services.js';
import { incidentsRoute } from './routes/incidents.js';
import { approvalsRoute } from './routes/approvals.js';
import { webhooksRoute } from './routes/webhooks.js';
import { streamRoute } from './routes/stream.js';
import { demoRoute } from './routes/demo.js';
import { actionsRoute } from './routes/actions.js';
import { orchestratorManager } from './monitoring/manager.js';
import { startJwtRefreshLoop } from './jobs/jwt-refresh.js';
import { seedDemoUser } from './jobs/seed-demo-user.js';
import { seedDemoWorkspace } from './jobs/seed-demo-workspace.js';
import { db, runMigrations } from './db.js';
import { workspaces } from '../../../db/schema.js';

const app = new Hono();
app.route('/', healthRoute);
app.route('/', servicesRoute);
app.route('/', incidentsRoute);
app.route('/', approvalsRoute);
app.route('/', webhooksRoute);
app.route('/', streamRoute);
app.route('/', demoRoute);
app.route('/', actionsRoute);

app.onError((err, c) => {
  console.error('[agent] route error:', err);
  return c.json({ error: err.message }, 500);
});

async function bootstrap(): Promise<void> {
  console.log(`[agent] booting in ${env.NODE_ENV} on port ${env.AGENT_PORT}`);

  if (env.NODE_ENV === 'production') {
    await runMigrations();
  }

  // Idempotent — safe on every boot, creates the public demo account if missing
  await seedDemoUser();
  // Idempotent — connects the demo user to the operator's Locus workspace via
  // SHIELD_DEMO_CLAW_KEY so the demo account has real services to monitor.
  await seedDemoWorkspace();

  startJwtRefreshLoop();

  // Attach all connected workspaces (one orchestrator each)
  const ws = await db.select().from(workspaces);
  for (const w of ws) {
    orchestratorManager.start(w.id).catch((err) =>
      console.error(`[orchestrator ${w.id}] failed:`, err),
    );
  }
}

serve({ fetch: app.fetch, port: env.AGENT_PORT }, (info) => {
  console.log(`[agent] listening on http://localhost:${info.port}`);
  bootstrap().catch((err) => {
    console.error('[agent] bootstrap failed:', err);
    process.exit(1);
  });
});
