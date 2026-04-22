import { eq } from 'drizzle-orm';
import { incidents, iocPatterns } from '../../../../db/schema.js';
import { db } from '../db.js';
import type { IncidentReport } from './schema.js';

/** Persist a suggested_ioc into the ioc_patterns table as enabled=false (not yet active). */
export async function persistSuggestedIoc(args: {
  incidentId: string;
  suggested: NonNullable<IncidentReport['suggested_ioc']>;
}): Promise<string | null> {
  if (!args.suggested) return null;
  const patternId = `suggested_${args.incidentId.slice(0, 8)}_${Date.now()}`;
  const [row] = await db
    .insert(iocPatterns)
    .values({
      patternId,
      category: args.suggested.category,
      regex: args.suggested.regex,
      baseSeverity: args.suggested.base_severity,
      source: 'ai_suggested',
      enabled: false,
      rationale: args.suggested.rationale,
      suggestedByIncidentId: args.incidentId,
    })
    .returning({ id: iocPatterns.id });
  return row?.id ?? null;
}

/** Promote a suggested pattern to active (enabled=true). Caller already resolved id from UI. */
export async function promoteIoc(iocId: string): Promise<void> {
  await db.update(iocPatterns).set({ enabled: true }).where(eq(iocPatterns.id, iocId));
}

/** Dismiss: keep the row for audit history but mark disabled. */
export async function dismissIoc(iocId: string): Promise<void> {
  await db.update(iocPatterns).set({ enabled: false }).where(eq(iocPatterns.id, iocId));
}
