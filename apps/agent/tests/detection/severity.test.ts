import { describe, it, expect } from 'vitest';
import { evaluateSeverity } from '../../src/detection/severity.js';

describe('evaluateSeverity', () => {
  const hit = (cat: string, id = cat + '_a') => ({ id, category: cat as any, pattern: { baseSeverity: 'MEDIUM' as const } });

  it('returns EXPOSURE on any secret_exposure hit', () => {
    const out = evaluateSeverity([hit('secret_exposure', 'secret_openai')], { rce_probe: 0 });
    expect(out.severity).toBe('EXPOSURE');
  });

  it('returns CRITICAL on malware_deploy hit', () => {
    const out = evaluateSeverity([hit('malware_deploy', 'malware_xmrig')], {});
    expect(out.severity).toBe('CRITICAL');
  });

  it('returns HIGH when rce_probe count ≥ 3 in window', () => {
    const out = evaluateSeverity([hit('rce_probe')], { rce_probe: 3 });
    expect(out.severity).toBe('HIGH');
  });

  it('returns MEDIUM on a single rce_probe hit', () => {
    const out = evaluateSeverity([hit('rce_probe')], { rce_probe: 1 });
    expect(out.severity).toBe('MEDIUM');
  });

  it('returns LOW on scanner_probe burst (≥10)', () => {
    const out = evaluateSeverity([hit('scanner_probe')], { scanner_probe: 12 });
    expect(out.severity).toBe('LOW');
  });

  it('suppresses scanner_probe below threshold', () => {
    const out = evaluateSeverity([hit('scanner_probe')], { scanner_probe: 5 });
    expect(out.severity).toBeNull();
  });

  it('returns MEDIUM on auth_brute_force ≥ 50', () => {
    const out = evaluateSeverity([hit('auth_brute_force')], { auth_brute_force: 50 });
    expect(out.severity).toBe('MEDIUM');
  });

  it('suppresses auth_brute_force below 50', () => {
    const out = evaluateSeverity([hit('auth_brute_force')], { auth_brute_force: 49 });
    expect(out.severity).toBeNull();
  });

  it('returns MEDIUM on any sqli_error hit', () => {
    const out = evaluateSeverity([hit('sqli_error')], {});
    expect(out.severity).toBe('MEDIUM');
  });

  it('picks the highest severity when multiple rules apply', () => {
    const hits = [hit('malware_deploy'), hit('scanner_probe')];
    const out = evaluateSeverity(hits, { scanner_probe: 11 });
    expect(out.severity).toBe('CRITICAL');
  });
});
