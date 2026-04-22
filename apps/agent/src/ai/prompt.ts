import { BUILTIN_PATTERNS } from '../detection/patterns.js';

/**
 * System prompt for Gemini's incident analysis call.
 * Stable text — the SDK's implicit caching benefits from it being identical across calls.
 */
export const SYSTEM_PROMPT = `You are ShieldWithLocus, an incident-analysis model for a runtime security product.
You receive one incident at a time as JSON: metadata about the service, which IOC patterns matched,
the evidence log lines buffered at detection time, and the response actions the agent already executed.

Your job is to produce a structured analysis with:
  - classification: what kind of attack this is (concrete, specific, not generic)
  - timeline: 3-10 key events with timestamps taken from the evidence
  - remediation: actionable steps (immediate / short-term / preventive)
  - suggested_ioc: a NEW regex pattern if the attacker used something not in our library, else null
  - executive_summary: one paragraph (<=120 words) suitable for a user card preview

Rules:
  1. Use ONLY information from the provided incident. Do not invent IOCs, hostnames, or CVEs.
  2. Confidence must be "high" only if the IOC matches are definitive AND the attack pattern is textbook.
  3. Suggested IOCs must be specific (no overly broad regex). Include rationale.
  4. Remediation "immediate" items must be actions the user can do in the next 5 minutes.
  5. Do not reference other incidents or external knowledge beyond common security primitives.
  6. Never output private keys, full JWTs, or leaked secrets verbatim — redact to their prefix + "<redacted>".`;

/**
 * Library reference. Included in the system prompt to ground suggestions against existing patterns.
 */
export function renderLibraryReference(): string {
  const lines: string[] = ['## Currently active IOC patterns'];
  const byCategory = BUILTIN_PATTERNS.reduce<Record<string, typeof BUILTIN_PATTERNS>>((acc, p) => {
    (acc[p.category] ||= []).push(p);
    return acc;
  }, {});
  for (const [cat, ps] of Object.entries(byCategory)) {
    lines.push(`\n### ${cat}`);
    for (const p of ps) {
      lines.push(`- ${p.id}: /${p.regex}/ — ${p.description ?? '(no description)'}`);
    }
  }
  return lines.join('\n');
}

export function buildSystemPrompt(): string {
  return `${SYSTEM_PROMPT}\n\n${renderLibraryReference()}`;
}
