import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock the ai SDK — streamObject returns a shape with partialObjectStream + object
vi.mock('ai', () => ({
  streamObject: vi.fn(),
}));

import { streamObject } from 'ai';
import { generateIncidentReport } from '../../src/ai/gemini.js';

const FIXTURE_REPORT = {
  classification: {
    attack_type: 'RCE probe with payload download attempt',
    confidence: 'high',
    likely_source: 'Commodity botnet',
    impact_assessment: 'Contained before payload ran',
  },
  timeline: [{ ts: '2026-04-20T14:02:11Z', event: 'VULN_ probe' }],
  remediation: {
    immediate: ['Rotate keys'],
    short_term: ['Patch Next.js'],
    preventive: ['Enable paranoid autonomy'],
  },
  suggested_ioc: null,
  executive_summary: 'Short summary that fits within the cap.',
};

function okStream(partials: any[] = [FIXTURE_REPORT], final: any = FIXTURE_REPORT) {
  return {
    partialObjectStream: (async function* () {
      for (const p of partials) yield p;
    })(),
    object: Promise.resolve(final),
  };
}

function throwingStream(err: Error) {
  const objectP = Promise.reject(err);
  // Pre-attach a no-op catch so vitest doesn't flag the unobserved rejection
  // when the partialObjectStream throws before the caller awaits .object.
  objectP.catch(() => {});
  return {
    partialObjectStream: (async function* () {
      throw err;
    })(),
    object: objectP,
  };
}

describe('generateIncidentReport', () => {
  beforeEach(() => {
    vi.mocked(streamObject).mockReset();
  });

  it('returns a parsed report on success', async () => {
    vi.mocked(streamObject).mockReturnValueOnce(okStream() as any);
    const out = await generateIncidentReport({
      apiKey: 'test',
      bundle: { incident: { id: 'x' } } as any,
    });
    expect(out.status).toBe('ready');
    expect(out.report?.classification.attack_type).toContain('RCE');
  });

  it('forwards every partial snapshot to onPartial', async () => {
    const onPartial = vi.fn();
    vi.mocked(streamObject).mockReturnValueOnce(
      okStream([
        { classification: { attack_type: 'RCE probe' } },
        { classification: { attack_type: 'RCE probe', confidence: 'high' } },
        FIXTURE_REPORT,
      ]) as any,
    );
    const out = await generateIncidentReport({
      apiKey: 'test',
      bundle: { incident: { id: 'x' } } as any,
      onPartial,
    });
    expect(out.status).toBe('ready');
    expect(onPartial).toHaveBeenCalledTimes(3);
    expect(onPartial.mock.calls[0][0].classification.attack_type).toBe('RCE probe');
    expect(onPartial.mock.calls[2][0].executive_summary).toBeDefined();
  });

  it('retries once with trimmed evidence on timeout-like error', async () => {
    const call = vi.mocked(streamObject);
    call
      .mockReturnValueOnce(throwingStream(new Error('timed out')) as any)
      .mockReturnValueOnce(okStream() as any);
    const out = await generateIncidentReport({
      apiKey: 'test',
      bundle: { incident: { id: 'x', evidence_lines: Array(50).fill({ ts: 't', line: 'l' }) } } as any,
    });
    expect(out.status).toBe('ready');
    expect(call).toHaveBeenCalledTimes(2);
    const secondCallArgs = call.mock.calls[1][0] as any;
    const parsed = JSON.parse(secondCallArgs.prompt);
    expect(parsed.incident.evidence_lines.length).toBeLessThanOrEqual(20);
  });

  it('returns status=failed when retries exhausted', async () => {
    vi.mocked(streamObject).mockReturnValue(throwingStream(new Error('no')) as any);
    const out = await generateIncidentReport({
      apiKey: 'test',
      bundle: { incident: { id: 'x' } } as any,
    });
    expect(out.status).toBe('failed');
    expect(out.report).toBeNull();
  });
});
