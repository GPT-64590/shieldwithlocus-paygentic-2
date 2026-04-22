import { Hono } from 'hono';
import { eq } from 'drizzle-orm';
import { incidents } from '../../../../db/schema.js';
import { db } from '../db.js';
import { publishEvent } from './stream.js';

export const demoRoute = new Hono();

const DEMO_ATTACKER_URL = process.env.DEMO_ATTACKER_URL ?? 'http://localhost:4200';

/**
 * Close any currently-open incident so the next attack opens a fresh one.
 * Demo-only: in real monitoring we WANT the grouping window to merge rapid
 * bursts into one incident; here we want one card per user click.
 */
async function closeOpenIncidents(): Promise<void> {
  const result = await db
    .update(incidents)
    .set({ status: 'resolved', closedAt: new Date() })
    .where(eq(incidents.status, 'open'))
    .returning({ id: incidents.id });
  if (result.length) {
    publishEvent({ type: 'incidents_closed', count: result.length });
  }
}

demoRoute.post('/api/demo/attack', async (c) => {
  await closeOpenIncidents();
  const category = c.req.query('category');
  const q = category ? `?category=${encodeURIComponent(category)}` : '';
  const res = await fetch(`${DEMO_ATTACKER_URL}/attack${q}`, { method: 'POST' });
  return c.json({ ok: res.ok, status: res.status, category: category ?? 'all' });
});
