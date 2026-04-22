import { describe, it, expect } from 'vitest';
import { shouldRollIntoExisting } from '../../src/incidents/grouping.js';

const base = new Date('2026-04-20T12:00:00Z').getTime();

describe('shouldRollIntoExisting', () => {
  it('rolls in when within window + shared category', () => {
    expect(
      shouldRollIntoExisting({
        lastEventMs: base,
        nowMs: base + 60_000,
        windowMs: 15 * 60_000,
        existingCategories: ['scanner_probe'],
        newCategories: ['scanner_probe'],
      }),
    ).toBe(true);
  });

  it('starts a new incident after window expires', () => {
    expect(
      shouldRollIntoExisting({
        lastEventMs: base,
        nowMs: base + 16 * 60_000,
        windowMs: 15 * 60_000,
        existingCategories: ['scanner_probe'],
        newCategories: ['scanner_probe'],
      }),
    ).toBe(false);
  });

  it('respects custom window', () => {
    expect(
      shouldRollIntoExisting({
        lastEventMs: base,
        nowMs: base + 120_000,
        windowMs: 60_000,
        existingCategories: ['scanner_probe'],
        newCategories: ['scanner_probe'],
      }),
    ).toBe(false);
  });

  it('starts a new incident when categories do not overlap', () => {
    // Same time window, but different attack phase → different category → new incident
    expect(
      shouldRollIntoExisting({
        lastEventMs: base,
        nowMs: base + 5_000,
        windowMs: 15 * 60_000,
        existingCategories: ['scanner_probe'],
        newCategories: ['auth_brute_force'],
      }),
    ).toBe(false);
  });

  it('rolls in when any category overlaps', () => {
    // Multi-category detection — one overlap is enough to keep grouping
    expect(
      shouldRollIntoExisting({
        lastEventMs: base,
        nowMs: base + 1_000,
        windowMs: 15 * 60_000,
        existingCategories: ['rce_probe'],
        newCategories: ['rce_probe', 'malware_deploy'],
      }),
    ).toBe(true);
  });

  it('rolls in when existing incident has no categories yet', () => {
    expect(
      shouldRollIntoExisting({
        lastEventMs: base,
        nowMs: base + 1_000,
        windowMs: 15 * 60_000,
        existingCategories: [],
        newCategories: ['scanner_probe'],
      }),
    ).toBe(true);
  });
});
