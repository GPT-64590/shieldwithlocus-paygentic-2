import { describe, it, expect } from 'vitest';
import { IncidentReportSchema } from '../../src/ai/schema.js';

const VALID_REPORT = {
  classification: {
    attack_type: 'RCE probe with payload download attempt',
    confidence: 'high',
    likely_source: 'Commodity botnet (VULN_ token fingerprint)',
    impact_assessment: 'Code execution achieved; payload download blocked.',
  },
  timeline: [
    { ts: '2026-04-20T14:02:11.431Z', event: 'First VULN_ probe' },
  ],
  remediation: {
    immediate: ['Rotate API keys'],
    short_term: ['Update Next.js to patched version'],
    preventive: ['Enable PARANOID autonomy'],
  },
  suggested_ioc: null,
  executive_summary: 'Commodity botnet probed the service with a Log4Shell variant and attempted to download a payload. Scale-to-zero containment fired at t=2s; rollback to v4 completed.',
};

describe('IncidentReportSchema', () => {
  it('accepts a valid report', () => {
    expect(() => IncidentReportSchema.parse(VALID_REPORT)).not.toThrow();
  });

  it('rejects when confidence is not in enum', () => {
    const bad = { ...VALID_REPORT, classification: { ...VALID_REPORT.classification, confidence: 'sometimes' } };
    expect(() => IncidentReportSchema.parse(bad)).toThrow();
  });

  it('accepts a suggested_ioc object', () => {
    const withIoc = {
      ...VALID_REPORT,
      suggested_ioc: {
        regex: 'malicious\\.cdn/.+\\.sh',
        category: 'malware_deploy',
        base_severity: 'HIGH',
        rationale: 'Novel payload host',
        confidence: 'medium',
      },
    };
    expect(() => IncidentReportSchema.parse(withIoc)).not.toThrow();
  });

  it('caps executive_summary length', () => {
    const long = 'x'.repeat(5000);
    const bad = { ...VALID_REPORT, executive_summary: long };
    expect(() => IncidentReportSchema.parse(bad)).toThrow();
  });

  it('requires at least one remediation bucket to be non-empty', () => {
    const empty = {
      ...VALID_REPORT,
      remediation: { immediate: [], short_term: [], preventive: [] },
    };
    expect(() => IncidentReportSchema.parse(empty)).toThrow();
  });
});
