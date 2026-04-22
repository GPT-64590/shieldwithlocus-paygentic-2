import { Hono } from 'hono';
import { desc, eq } from 'drizzle-orm';
import { incidents, evidence, auditLog, iocPatterns, services } from '../../../../db/schema.js';
import { db } from '../db.js';
import { promoteIoc, dismissIoc } from '../ai/ioc-suggest.js';

export const incidentsRoute = new Hono();

incidentsRoute.get('/api/incidents', async (c) => {
  const demoFilter = c.req.query('demo');
  let query = db
    .select({
      incident: incidents,
      serviceName: services.name,
    })
    .from(incidents)
    .leftJoin(services, eq(incidents.serviceId, services.id));
  if (demoFilter === 'true') query = query.where(eq(incidents.isDemo, true)) as any;
  if (demoFilter === 'false') query = query.where(eq(incidents.isDemo, false)) as any;
  const rows = await query.orderBy(desc(incidents.openedAt)).limit(100);
  // Project a primaryCategory field from matchedIocs — the highest-count
  // category wins; ties fall to the first seen. Keeps the DB normalised while
  // the dashboard gets a clean top-level field for its Category column.
  const out = rows.map((r) => ({
    ...r.incident,
    serviceName: r.serviceName ?? null,
    primaryCategory: pickPrimaryCategory(r.incident.matchedIocs),
  }));
  return c.json({ incidents: out });
});

function pickPrimaryCategory(
  matched: Array<{ id: string; count: number; category: string }> | null | undefined,
): string | null {
  if (!matched || matched.length === 0) return null;
  const byCat = new Map<string, number>();
  for (const m of matched) byCat.set(m.category, (byCat.get(m.category) ?? 0) + (m.count ?? 1));
  let best: { cat: string; count: number } | null = null;
  for (const [cat, count] of byCat) {
    if (!best || count > best.count) best = { cat, count };
  }
  return best?.cat ?? null;
}

incidentsRoute.get('/api/incidents/:id', async (c) => {
  const id = c.req.param('id');
  const [row] = await db.select().from(incidents).where(eq(incidents.id, id));
  if (!row) return c.json({ error: 'not found' }, 404);
  const ev = await db.select().from(evidence).where(eq(evidence.incidentId, id));
  const audit = await db.select().from(auditLog).where(eq(auditLog.incidentId, id));
  const suggested = await db
    .select()
    .from(iocPatterns)
    .where(eq(iocPatterns.suggestedByIncidentId, id));
  const incident = { ...row, primaryCategory: pickPrimaryCategory(row.matchedIocs) };
  return c.json({ incident, evidence: ev, audit, suggestedIocs: suggested });
});

incidentsRoute.post('/api/incidents/:id/ioc/:iocId/approve', async (c) => {
  const iocId = c.req.param('iocId');
  await promoteIoc(iocId);
  return c.json({ ok: true });
});

incidentsRoute.post('/api/incidents/:id/ioc/:iocId/dismiss', async (c) => {
  const iocId = c.req.param('iocId');
  await dismissIoc(iocId);
  return c.json({ ok: true });
});

incidentsRoute.get('/api/incidents/:id/export', async (c) => {
  const id = c.req.param('id');
  const [incident] = await db.select().from(incidents).where(eq(incidents.id, id));
  if (!incident) return c.json({ error: 'not found' }, 404);
  const ev = await db.select().from(evidence).where(eq(evidence.incidentId, id));
  const audit = await db.select().from(auditLog).where(eq(auditLog.incidentId, id));
  const cls: any = incident.classification;
  const remed: any = incident.remediation;

  const md: string[] = [];
  md.push(`# Incident ${id.slice(0, 8)} — ${cls?.attack_type ?? incident.severity}`);
  md.push('');
  md.push(`- **Severity:** ${incident.severity}`);
  md.push(`- **Opened:** ${new Date(incident.openedAt).toISOString()}`);
  md.push(`- **Source (likely):** ${cls?.likely_source ?? 'unknown'}`);
  md.push(`- **Confidence:** ${cls?.confidence ?? 'n/a'}`);
  md.push('');
  if (cls?.impact_assessment) {
    md.push('## Impact');
    md.push(cls.impact_assessment);
    md.push('');
  }
  if ((incident.timeline as any[] | null)?.length) {
    md.push('## Timeline');
    for (const t of incident.timeline as any[]) md.push(`- \`${t.ts}\` ${t.event}`);
    md.push('');
  }
  if (audit.length) {
    md.push('## Actions taken');
    for (const a of audit) md.push(`- \`${new Date(a.createdAt).toISOString()}\` ${a.actionKind} — ${a.errorMessage ?? 'ok'}`);
    md.push('');
  }
  if (remed) {
    md.push('## Remediation');
    for (const bucket of ['immediate', 'short_term', 'preventive'] as const) {
      if (remed[bucket]?.length) {
        md.push(`### ${bucket.replace('_', ' ')}`);
        for (const r of remed[bucket]) md.push(`- ${r}`);
        md.push('');
      }
    }
  }
  if (ev.length) {
    md.push('## Evidence (log lines)');
    md.push('```');
    for (const e of ev.slice(0, 60)) md.push(`${e.logTs} ${e.logLine}`);
    md.push('```');
  }
  c.header('content-type', 'text/markdown; charset=utf-8');
  c.header('content-disposition', `attachment; filename=incident-${id.slice(0, 8)}.md`);
  return c.body(md.join('\n'));
});
