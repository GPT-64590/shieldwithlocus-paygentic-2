import type { Severity } from '@shield/shared';
import type { MatchHit } from './matcher.js';

const ORDER: Record<Severity, number> = {
  INFO: 0, LOW: 1, MEDIUM: 2, HIGH: 3, CRITICAL: 4, EXPOSURE: 5,
};

export interface SeverityResult {
  severity: Severity | null;
  triggers: string[]; // rule names that fired, for UI transparency
}

/**
 * Decide the severity for a set of hits + running category counts.
 * Rules per spec §5.3:
 *   - any secret_exposure hit           → EXPOSURE
 *   - any malware_deploy hit            → CRITICAL
 *   - rce_probe ≥ 3 in window           → HIGH
 *   - rce_probe (1-2 in window)         → MEDIUM
 *   - scanner_probe ≥ 10 in window      → LOW
 *   - auth_brute_force ≥ 50 in window   → MEDIUM
 *   - sqli_error ≥ 1                    → MEDIUM
 * Multiple rules may fire; return the highest severity and the list of triggers.
 */
export function evaluateSeverity(
  hits: MatchHit[],
  counts: Record<string, number>,
): SeverityResult {
  const triggers: string[] = [];
  const fired: Severity[] = [];

  const has = (cat: string) => hits.some((h) => h.category === cat);
  const count = (cat: string) => counts[cat] ?? 0;

  if (has('secret_exposure')) {
    triggers.push('secret_exposure:hit');
    fired.push('EXPOSURE');
  }
  if (has('malware_deploy')) {
    triggers.push('malware_deploy:hit');
    fired.push('CRITICAL');
  }
  if (has('rce_probe')) {
    if (count('rce_probe') >= 3) {
      triggers.push('rce_probe:>=3_in_window');
      fired.push('HIGH');
    } else {
      triggers.push('rce_probe:hit');
      fired.push('MEDIUM');
    }
  }
  if (has('scanner_probe') && count('scanner_probe') >= 10) {
    triggers.push('scanner_probe:>=10_in_window');
    fired.push('LOW');
  }
  if (has('auth_brute_force') && count('auth_brute_force') >= 50) {
    triggers.push('auth_brute_force:>=50_in_window');
    fired.push('MEDIUM');
  }
  if (has('sqli_error')) {
    triggers.push('sqli_error:hit');
    fired.push('MEDIUM');
  }

  if (fired.length === 0) return { severity: null, triggers: [] };

  const chosen = fired.reduce((a, b) => (ORDER[a] >= ORDER[b] ? a : b));
  return { severity: chosen, triggers };
}
