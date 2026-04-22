import {
  pgTable,
  uuid,
  text,
  timestamp,
  integer,
  boolean,
  jsonb,
  pgEnum,
  uniqueIndex,
  index,
} from 'drizzle-orm/pg-core';

import {
  SEVERITY,
  AUTONOMY,
  ACTION_KIND,
  APPROVAL_KIND,
  APPROVAL_STATUS,
  INCIDENT_STATUS,
} from '../packages/shared/src/types';

export const severityEnum = pgEnum('severity', SEVERITY);
export const autonomyEnum = pgEnum('autonomy', AUTONOMY);
export const actionKindEnum = pgEnum('action_kind', ACTION_KIND);
export const approvalKindEnum = pgEnum('approval_kind', APPROVAL_KIND);
export const approvalStatusEnum = pgEnum('approval_status', APPROVAL_STATUS);
export const incidentStatusEnum = pgEnum('incident_status', INCIDENT_STATUS);

/** Dashboard user (ShieldWithLocus account, not Locus account). */
export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

/** A connected Locus workspace. One per user for MVP. Stores encrypted API key + JWT. */
export const workspaces = pgTable('workspaces', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  locusWorkspaceId: text('locus_workspace_id').notNull(),
  locusEmail: text('locus_email').notNull(),
  apiKeyEncrypted: text('api_key_encrypted').notNull(),
  jwtEncrypted: text('jwt_encrypted').notNull(),
  jwtExpiresAt: timestamp('jwt_expires_at', { withTimezone: true }).notNull(),
  needsReauth: boolean('needs_reauth').default(false).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

/** A Locus service being monitored. Discovered at connect time + kept in sync. */
export const services = pgTable(
  'services',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id').notNull().references(() => workspaces.id, { onDelete: 'cascade' }),
    locusServiceId: text('locus_service_id').notNull(),
    locusProjectId: text('locus_project_id').notNull(),
    locusEnvironmentId: text('locus_environment_id').notNull(),
    name: text('name').notNull(),
    serviceUrl: text('service_url').notNull(),
    autonomy: autonomyEnum('autonomy').default('observe').notNull(),
    monitoring: boolean('monitoring').default(true).notNull(),
    lastEventAt: timestamp('last_event_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    uqLocus: uniqueIndex('services_locus_service_id_uq').on(t.locusServiceId),
  }),
);

/** Registered Locus webhook (per project) for pre-deploy secret scans + event taps. */
export const webhooks = pgTable('webhooks', {
  id: uuid('id').defaultRandom().primaryKey(),
  workspaceId: uuid('workspace_id').notNull().references(() => workspaces.id, { onDelete: 'cascade' }),
  locusWebhookId: text('locus_webhook_id').notNull(),
  locusProjectId: text('locus_project_id').notNull(),
  secretEncrypted: text('secret_encrypted').notNull(),
  events: jsonb('events').$type<string[]>().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

/** IOC pattern library. Built-in + AI-suggested + user-custom rows. */
export const iocPatterns = pgTable(
  'ioc_patterns',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    patternId: text('pattern_id').notNull(),
    category: text('category').notNull(),
    regex: text('regex').notNull(),
    baseSeverity: severityEnum('base_severity').notNull(),
    source: text('source').notNull(), // 'builtin' | 'ai_suggested' | 'user_custom'
    enabled: boolean('enabled').default(true).notNull(),
    rationale: text('rationale'),
    suggestedByIncidentId: uuid('suggested_by_incident_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    uqPid: uniqueIndex('ioc_patterns_pattern_id_uq').on(t.patternId),
  }),
);

/** One row per incident. Multiple matches + actions hang off this row. */
export const incidents = pgTable(
  'incidents',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    serviceId: uuid('service_id').notNull().references(() => services.id, { onDelete: 'cascade' }),
    severity: severityEnum('severity').notNull(),
    status: incidentStatusEnum('status').default('open').notNull(),
    openedAt: timestamp('opened_at', { withTimezone: true }).defaultNow().notNull(),
    closedAt: timestamp('closed_at', { withTimezone: true }),
    matchedIocs: jsonb('matched_iocs').$type<Array<{ id: string; count: number; category: string }>>().notNull(),
    executiveSummary: text('executive_summary'),
    classification: jsonb('classification').$type<Record<string, unknown>>(),
    timeline: jsonb('timeline').$type<Array<{ ts: string; event: string }>>(),
    remediation: jsonb('remediation').$type<{ immediate: string[]; short_term: string[]; preventive: string[] }>(),
    reportStatus: text('report_status').default('pending').notNull(), // pending | ready | failed
    isDemo: boolean('is_demo').default(false).notNull(),
  },
  (t) => ({
    byService: index('incidents_service_opened_idx').on(t.serviceId, t.openedAt),
  }),
);

/** Individual matched log lines captured as evidence. */
export const evidence = pgTable('evidence', {
  id: uuid('id').defaultRandom().primaryKey(),
  incidentId: uuid('incident_id').notNull().references(() => incidents.id, { onDelete: 'cascade' }),
  capturedAt: timestamp('captured_at', { withTimezone: true }).defaultNow().notNull(),
  logTs: text('log_ts').notNull(),
  logStream: text('log_stream').notNull(), // 'stdout' | 'stderr'
  logLine: text('log_line').notNull(),
  matchedIocId: text('matched_ioc_id'),
});

/** Audit trail for every Locus API call made in response to an incident. */
export const auditLog = pgTable(
  'audit_log',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    incidentId: uuid('incident_id').references(() => incidents.id, { onDelete: 'set null' }),
    serviceId: uuid('service_id').references(() => services.id, { onDelete: 'set null' }),
    actionKind: actionKindEnum('action_kind').notNull(),
    actorKind: text('actor_kind').notNull(), // 'agent' | 'user'
    actorId: text('actor_id'), // userId or 'agent'
    payload: jsonb('payload').$type<Record<string, unknown>>(),
    response: jsonb('response').$type<Record<string, unknown>>(),
    statusCode: integer('status_code'),
    errorMessage: text('error_message'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    uqIncidentAction: uniqueIndex('audit_log_incident_action_uq').on(t.incidentId, t.actionKind),
  }),
);

/** Pending human-approval requests for Tier 3 / risky actions. */
export const approvals = pgTable('approvals', {
  id: uuid('id').defaultRandom().primaryKey(),
  incidentId: uuid('incident_id').notNull().references(() => incidents.id, { onDelete: 'cascade' }),
  kind: approvalKindEnum('kind').notNull(),
  payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
  status: approvalStatusEnum('status').default('pending').notNull(),
  requestedAt: timestamp('requested_at', { withTimezone: true }).defaultNow().notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  actedAt: timestamp('acted_at', { withTimezone: true }),
  actedBy: uuid('acted_by').references(() => users.id, { onDelete: 'set null' }),
});

/** NextAuth sessions (minimal — CredentialsProvider only, JWT session). */
export const sessions = pgTable('sessions', {
  id: text('id').primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  expires: timestamp('expires', { withTimezone: true }).notNull(),
});
