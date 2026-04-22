import type { IocCategory } from '@shield/shared';
import type { IocPattern } from './patterns.js';

export interface MatchHit {
  id: string;
  category: IocCategory;
  pattern: IocPattern;
}

export type CompiledPatterns = Record<string, { patterns: IocPattern[]; regex: RegExp }>;

/**
 * Compile IOC patterns into one composite RegExp per category using alternation.
 * A single pass per line per category — O(#categories) work per line, not O(#patterns).
 */
export function compilePatterns(patterns: IocPattern[]): CompiledPatterns {
  const grouped: Record<string, IocPattern[]> = {};
  for (const p of patterns) {
    (grouped[p.category] ||= []).push(p);
  }
  const out: CompiledPatterns = {};
  for (const [category, cat] of Object.entries(grouped)) {
    // Each alternate is wrapped in a non-capturing group so the whole line can report a hit.
    const source = cat.map((p) => `(?:${p.regex})`).join('|');
    out[category] = { patterns: cat, regex: new RegExp(source, 'g') };
  }
  return out;
}

/**
 * Apply compiled patterns to a line. For each category that matches,
 * find which specific pattern(s) produced the match and run their optional context checks.
 * Returns at most one hit per IOC id per line.
 */
export function matchLine(
  line: string,
  compiled: CompiledPatterns,
  allPatterns: IocPattern[],
): MatchHit[] {
  const hits: MatchHit[] = [];
  for (const [category, { regex, patterns }] of Object.entries(compiled)) {
    if (!regex.test(line)) {
      regex.lastIndex = 0;
      continue;
    }
    regex.lastIndex = 0;
    // Identify which specific patterns matched (needed for context checks + IDs).
    for (const p of patterns) {
      const individual = new RegExp(p.regex);
      if (!individual.test(line)) continue;
      if (p.contextCheck && !p.contextCheck(line)) continue;
      hits.push({ id: p.id, category: category as IocCategory, pattern: p });
    }
  }
  return hits;
}

export function loadBuiltin(): { patterns: IocPattern[]; compiled: CompiledPatterns } {
  // Dynamic import is async in ESM; use a synchronous workaround via direct import
  // This function is only called from non-test runtime code.
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { BUILTIN_PATTERNS } = require('./patterns.js') as typeof import('./patterns.js');
  return { patterns: BUILTIN_PATTERNS, compiled: compilePatterns(BUILTIN_PATTERNS) };
}
