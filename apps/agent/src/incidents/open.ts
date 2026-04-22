import { and, desc, eq } from 'drizzle-orm';
import { incidents, evidence } from '../../../../db/schema.js';
import type { Severity } from '@shield/shared';
import { db } from '../db.js';
import type { MatchHit } from '../detection/matcher.js';
import type { BufferEntry } from '../detection/buffer.js';
import { DEFAULT_INCIDENT_WINDOW_MS, shouldRollIntoExisting } from './grouping.js';

const ORDER: Record<Severity, number> = { INFO: 0, LOW: 1, MEDIUM: 2, HIGH: 3, CRITICAL: 4, EXPOSURE: 5 };

export interface OpenIncidentResult {
  incidentId: string;
  isNew: boolean;
  severity: Severity;
}

/** Open a new incident or extend the most recent open one for this service. */
export async function openOrExtendIncident(args: {
  serviceId: string;
  severity: Severity;
  hits: MatchHit[];
  evidenceLines: BufferEntry[];
  isDemo?: boolean;
}): Promise<OpenIncidentResult> {
  const nowMs = Date.now();

  // Look for the most recent open incident on this service
  const [mostRecent] = await db
    .select()
    .from(incidents)
    .where(and(eq(incidents.serviceId, args.serviceId), eq(incidents.status, 'open')))
    .orderBy(desc(incidents.openedAt))
    .limit(1);

  let targetId: string;
  let isNew = true;
  let effectiveSeverity: Severity = args.severity;

  const matchedIocs = args.hits.reduce<Array<{ id: string; count: number; category: string }>>((acc, h) => {
    const existing = acc.find((x) => x.id === h.id);
    if (existing) existing.count++;
    else acc.push({ id: h.id, count: 1, category: h.category });
    return acc;
  }, []);

  const existingCategories = (mostRecent?.matchedIocs ?? []).map((i) => i.category);
  const newCategories = args.hits.map((h) => h.category);

  if (mostRecent && shouldRollIntoExisting({
    lastEventMs: new Date(mostRecent.openedAt).getTime(), // approximation; swap with explicit last-event ts if persisted
    nowMs,
    windowMs: DEFAULT_INCIDENT_WINDOW_MS,
    existingCategories,
    newCategories,
  })) {
    targetId = mostRecent.id;
    isNew = false;
    // Monotonic: only upgrade severity, never downgrade
    if (ORDER[args.severity] > ORDER[mostRecent.severity as Severity]) {
      effectiveSeverity = args.severity;
      await db.update(incidents).set({ severity: args.severity }).where(eq(incidents.id, mostRecent.id));
    } else {
      effectiveSeverity = mostRecent.severity as Severity;
    }
    // Merge matched IOCs
    const merged = [...(mostRecent.matchedIocs ?? []), ...matchedIocs];
    await db.update(incidents).set({ matchedIocs: merged }).where(eq(incidents.id, mostRecent.id));
  } else {
    const [row] = await db
      .insert(incidents)
      .values({
        serviceId: args.serviceId,
        severity: args.severity,
        matchedIocs,
        isDemo: args.isDemo ?? false,
      })
      .returning({ id: incidents.id });
    targetId = row!.id;
  }

  // Persist evidence lines
  if (args.evidenceLines.length > 0) {
    await db.insert(evidence).values(
      args.evidenceLines.map((e) => ({
        incidentId: targetId,
        logTs: String(e.ts),
        logStream: e.stream ?? 'stdout',
        logLine: e.line,
        matchedIocId: e.categoryHits?.[0] ?? null,
      })),
    );
  }

  return { incidentId: targetId, isNew, severity: effectiveSeverity };
}
