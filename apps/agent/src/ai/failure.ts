/**
 * Trim the evidence_lines array in the bundle to at most `maxLines` entries,
 * keeping the latest matches. Used on retry when the full bundle timed out.
 */
export function trimBundle<T extends { incident: { evidence_lines?: unknown[] } }>(
  bundle: T,
  maxLines: number,
): T {
  const lines = bundle.incident.evidence_lines ?? [];
  if (lines.length <= maxLines) return bundle;
  return {
    ...bundle,
    incident: {
      ...bundle.incident,
      evidence_lines: lines.slice(-maxLines),
    },
  };
}

export function isRetryable(err: unknown): boolean {
  const msg = (err as Error).message ?? '';
  return /timed out|timeout|ETIMEDOUT|rate limit|429|503|504/i.test(msg);
}
