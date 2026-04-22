import { z } from 'zod';

const Confidence = z.enum(['high', 'medium', 'low']);

export const SuggestedIocSchema = z.object({
  regex: z.string().min(1).max(500),
  category: z.enum([
    'rce_probe',
    'scanner_probe',
    'malware_deploy',
    'secret_exposure',
    'auth_brute_force',
    'sqli_error',
  ]),
  base_severity: z.enum(['INFO', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL', 'EXPOSURE']),
  rationale: z.string().min(5).max(1000),
  confidence: Confidence,
});

export const IncidentReportSchema = z.object({
  classification: z.object({
    attack_type: z.string().min(3).max(200),
    confidence: Confidence,
    likely_source: z.string().min(3).max(300),
    impact_assessment: z.string().min(5).max(1000),
  }),
  timeline: z.array(z.object({ ts: z.string(), event: z.string().min(1).max(200) })).min(1).max(30),
  remediation: z
    .object({
      immediate: z.array(z.string().min(2).max(300)),
      short_term: z.array(z.string().min(2).max(300)),
      preventive: z.array(z.string().min(2).max(300)),
    })
    .refine(
      (r) => r.immediate.length + r.short_term.length + r.preventive.length > 0,
      { message: 'at least one remediation bucket must be non-empty' },
    ),
  suggested_ioc: SuggestedIocSchema.nullable(),
  executive_summary: z.string().min(20).max(900),
});

export type IncidentReport = z.infer<typeof IncidentReportSchema>;
