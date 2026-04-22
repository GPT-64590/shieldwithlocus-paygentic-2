/**
 * Shared domain types across all ShieldWithLocus services.
 * Single source of truth for enums used in Postgres schema, API contracts, and UI.
 */

export const SEVERITY = ['INFO', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL', 'EXPOSURE'] as const;
export type Severity = (typeof SEVERITY)[number];

export const IOC_CATEGORY = [
  'rce_probe',
  'scanner_probe',
  'malware_deploy',
  'secret_exposure',
  'auth_brute_force',
  'sqli_error',
] as const;
export type IocCategory = (typeof IOC_CATEGORY)[number];

export const AUTONOMY = ['observe', 'contain', 'recover', 'paranoid'] as const;
export type Autonomy = (typeof AUTONOMY)[number];

export const ACTION_KIND = [
  'alert',
  'forensic_capture',
  'breadth_search',
  'scale_to_zero',
  'rollback',
  'restart',
  'rebuild',
  'autodeploy_disable',
  'secret_rotation_marked',
  'cancel_deploy',
] as const;
export type ActionKind = (typeof ACTION_KIND)[number];

export const APPROVAL_KIND = [
  'rebuild',
  'teardown',
  'secret_rotation',
  'scale_back_up_risky',
  'keep_paused',
] as const;
export type ApprovalKind = (typeof APPROVAL_KIND)[number];

export const APPROVAL_STATUS = ['pending', 'applied', 'expired', 'rejected'] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUS)[number];

export const DETECTION_STATUS = ['matched', 'suppressed'] as const;
export type DetectionStatus = (typeof DETECTION_STATUS)[number];

export const INCIDENT_STATUS = ['open', 'contained', 'recovered', 'resolved', 'dismissed'] as const;
export type IncidentStatus = (typeof INCIDENT_STATUS)[number];
