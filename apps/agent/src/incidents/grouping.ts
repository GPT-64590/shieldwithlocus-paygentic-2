/**
 * Decide whether a new detection event should roll into the most recent open
 * incident. Two-factor:
 *   1. Within the time window (avoid grouping stale incidents forever)
 *   2. Shares at least one IOC category with the existing incident
 *      (different categories = different attack phases = separate incidents)
 *
 * Category overlap is what makes a full-campaign demo produce one row per
 * phase instead of a single escalating megarow — phase 1 (scanner) shares no
 * category with phase 2 (brute force), so phase 2 opens a fresh incident.
 * Within a phase, all lines share the same category and keep merging.
 */
export function shouldRollIntoExisting(args: {
  lastEventMs: number;
  nowMs: number;
  windowMs: number;
  existingCategories: readonly string[];
  newCategories: readonly string[];
}): boolean {
  const inWindow = args.nowMs - args.lastEventMs <= args.windowMs;
  if (!inWindow) return false;
  if (args.existingCategories.length === 0) return true;
  const existing = new Set(args.existingCategories);
  return args.newCategories.some((c) => existing.has(c));
}

export const DEFAULT_INCIDENT_WINDOW_MS = 15 * 60 * 1000;
