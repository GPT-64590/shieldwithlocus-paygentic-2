import { eq } from 'drizzle-orm';
import { decrypt } from '@shield/shared';
import { SseSubscriber, LocusClient, LocusEndpoints, exchangeKeyForJwt } from '@shield/locus-client';
import { services, workspaces, incidents } from '../../../../db/schema.js';
// Throttle per-service DB updates for lastEventAt — one write every 10s is plenty
// granular for the UI without hammering Postgres on a log storm.
const lastEventFlush = new Map<string, number>();
const LAST_EVENT_MIN_INTERVAL_MS = 10_000;
import { db } from '../db.js';
import { env } from '../env.js';
import { compilePatterns, matchLine } from '../detection/matcher.js';
import { BUILTIN_PATTERNS } from '../detection/patterns.js';
import { RingBuffer } from '../detection/buffer.js';
import { evaluateSeverity } from '../detection/severity.js';
import { openOrExtendIncident } from '../incidents/open.js';
import { planActions, runActions } from '../response/executor.js';
import { generateIncidentReport, type IncidentBundle } from '../ai/gemini.js';
import { persistSuggestedIoc } from '../ai/ioc-suggest.js';
import { reportRateLimiter } from '../ai/rate-limit.js';
import { publishEvent } from '../routes/stream.js';
import type { IocPattern } from '../detection/patterns.js';
import type { CompiledPatterns } from '../detection/matcher.js';

interface ServiceRuntime {
  serviceRowId: string;
  locusServiceId: string;
  autonomy: 'observe' | 'contain' | 'recover' | 'paranoid';
  buffer: RingBuffer;
  subscriber: SseSubscriber;
}

export class WorkspaceOrchestrator {
  private readonly patterns: IocPattern[] = BUILTIN_PATTERNS;
  private readonly compiled: CompiledPatterns = compilePatterns(BUILTIN_PATTERNS);
  private readonly runtimes = new Map<string, ServiceRuntime>();
  private readonly serviceQueues = new Map<string, Promise<void>>();
  // Set of incidentIds currently generating a report. Second-chance dedupe —
  // DB is still the source of truth (checked first), this guards against
  // concurrent triggers within a single tick before the first write lands.
  private readonly reportInFlight = new Set<string>();
  private client: LocusClient | null = null;
  private endpoints: LocusEndpoints | null = null;

  constructor(private readonly workspaceId: string) {}

  async start(): Promise<void> {
    const [ws] = await db.select().from(workspaces).where(eq(workspaces.id, this.workspaceId));
    if (!ws) throw new Error(`workspace not found: ${this.workspaceId}`);

    // Token supplier refreshes from DB each call so rotations propagate without restart
    const getToken = async () => {
      const [row] = await db.select().from(workspaces).where(eq(workspaces.id, this.workspaceId));
      if (!row) throw new Error('workspace row missing');
      return decrypt(row.jwtEncrypted, env.ENCRYPTION_KEY);
    };

    this.client = new LocusClient({ baseUrl: env.LOCUS_API_BASE, getToken });
    this.endpoints = new LocusEndpoints(this.client);

    const svcRows = await db.select().from(services).where(eq(services.workspaceId, this.workspaceId));

    for (const svc of svcRows) {
      if (!svc.monitoring) continue;
      await this.attachService(svc);
    }
  }

  private async attachService(svc: typeof services.$inferSelect): Promise<void> {
    console.log(`[orchestrator] attaching service ${svc.name} (${svc.locusServiceId})`);
    const buffer = new RingBuffer({ capacity: 500, windowMs: 60_000 });
    const subscriber = new SseSubscriber({
      baseUrl: env.LOCUS_API_BASE,
      serviceId: svc.locusServiceId,
      getToken: async () => {
        const [row] = await db.select().from(workspaces).where(eq(workspaces.id, this.workspaceId));
        return decrypt(row!.jwtEncrypted, env.ENCRYPTION_KEY);
      },
      onLine: (ev) => this.handleLogLine(svc, ev, buffer),
      onDisconnect: (reason) => console.warn(`[SSE] ${svc.locusServiceId} disconnected: ${reason}`),
    });

    this.runtimes.set(svc.id, {
      serviceRowId: svc.id,
      locusServiceId: svc.locusServiceId,
      autonomy: svc.autonomy,
      buffer,
      subscriber,
    });

    subscriber.start().catch((err) => {
      console.error(`[SSE] ${svc.locusServiceId} giving up:`, err);
    });
  }

  private async handleLogLine(svc: typeof services.$inferSelect, ev: any, buffer: RingBuffer): Promise<void> {
    // Serialize per service so concurrent log lines can't race the open/extend check.
    const prev = this.serviceQueues.get(svc.id) ?? Promise.resolve();
    const next = prev.then(async () => {
      try {
        await this.handleLogLineInner(svc, ev, buffer);
      } catch (err) {
        console.error('[orchestrator] handleLogLine failed:', (err as Error).stack ?? err);
      }
    });
    this.serviceQueues.set(svc.id, next);
    return next;
  }

  private async handleLogLineInner(svc: typeof services.$inferSelect, ev: any, buffer: RingBuffer): Promise<void> {
    if (ev.type !== 'log' || !ev.message) return;
    const nowMs = Date.now();
    const hits = matchLine(ev.message, this.compiled, this.patterns);

    buffer.push({
      ts: nowMs,
      line: ev.message,
      categoryHits: hits.map((h) => h.category),
    });

    // Fan-out raw log line to dashboard terminal (always, whether it matched or not)
    publishEvent({
      type: 'log_line',
      ts: nowMs,
      serviceId: svc.id,
      serviceName: svc.name,
      message: String(ev.message),
      hits: hits.map((h) => ({ id: h.id, category: h.category })),
    });

    // Throttled lastEventAt update on the service row (best-effort; failures don't block detection)
    const lastFlushed = lastEventFlush.get(svc.id) ?? 0;
    if (nowMs - lastFlushed >= LAST_EVENT_MIN_INTERVAL_MS) {
      lastEventFlush.set(svc.id, nowMs);
      void db
        .update(services)
        .set({ lastEventAt: new Date(nowMs) })
        .where(eq(services.id, svc.id))
        .catch((err: unknown) =>
          console.warn('[orchestrator] lastEventAt update failed:', (err as Error).message),
        );
    }

    if (hits.length === 0) return;

    buffer.prune(nowMs);
    const counts = buffer.countByCategory(nowMs);
    const { severity } = evaluateSeverity(hits, counts);
    if (!severity) return;
    console.log(`[detect] ${svc.name} severity=${severity} iocs=${hits.map((h) => h.id).join(',')}`);

    // Open or extend incident
    const { incidentId, isNew, severity: effectiveSeverity } = await openOrExtendIncident({
      serviceId: svc.id,
      severity,
      hits,
      evidenceLines: buffer.snapshot().filter((e) => (e.categoryHits ?? []).length > 0).slice(-50),
    });

    // Plan + run response actions
    const actions = planActions(svc.autonomy, severity);
    if (!this.endpoints) return;

    // For rollback we need the current deployment id — fetch latest healthy.
    // This is best-effort — if the endpoint blips, detection + report still proceed.
    let current = '';
    try {
      const { deployments } = await this.endpoints.listDeployments(svc.locusServiceId);
      current = deployments[0]?.id ?? '';
    } catch (err) {
      console.warn('[orchestrator] listDeployments failed, skipping rollback:', (err as Error).message);
    }

    await runActions({
      endpoints: this.endpoints,
      incidentId,
      serviceId: svc.id,
      locusServiceId: svc.locusServiceId,
      currentDeploymentId: current,
      hits,
      actions,
    });

    // Fire-and-forget: Gemini report runs async; result persisted into incident row.
    // Only run on a NEWLY-opened incident — extensions (rolled-in log lines)
    // should not re-fire Gemini for an incident whose report is already in
    // flight or already ready.
    if (isNew) {
      void this.runReport(incidentId, svc, hits, effectiveSeverity, buffer.snapshot());
    }
  }

  private async runReport(
    incidentId: string,
    svc: typeof services.$inferSelect,
    hits: any[],
    severity: string,
    evidenceLines: any[],
  ): Promise<void> {
    // In-memory concurrency guard — second trigger in the same tick is dropped.
    if (this.reportInFlight.has(incidentId)) {
      console.log(`[report] ${incidentId} already generating, skip`);
      return;
    }
    // DB check — if a prior run already persisted a report (e.g. after restart
    // or rapid re-trigger), don't regenerate.
    const [existing] = await db
      .select({ reportStatus: incidents.reportStatus })
      .from(incidents)
      .where(eq(incidents.id, incidentId));
    if (existing?.reportStatus === 'ready') {
      console.log(`[report] ${incidentId} already ready, skip`);
      return;
    }
    // Rate limit: 60 reports/hour.
    if (!reportRateLimiter.tryAcquire()) {
      console.warn(`[report] rate limit hit — skipping ${incidentId}`);
      await db
        .update(incidents)
        .set({ reportStatus: 'rate_limited' })
        .where(eq(incidents.id, incidentId));
      publishEvent({ type: 'report_rate_limited', incidentId });
      return;
    }

    this.reportInFlight.add(incidentId);

    const apiKey = env.GOOGLE_GENERATIVE_AI_API_KEY;
    const bundle: IncidentBundle = {
      incident: {
        id: incidentId,
        severity,
        service: { name: svc.name, id: svc.id },
        window: { start: new Date(Date.now() - 60_000).toISOString(), end: new Date().toISOString() },
        matched_iocs: hits.reduce<Array<{ id: string; count: number; category: string }>>((acc, h) => {
          const x = acc.find((y) => y.id === h.id);
          if (x) x.count++;
          else acc.push({ id: h.id, count: 1, category: h.category });
          return acc;
        }, []),
        evidence_lines: evidenceLines.slice(-50).map((e: any) => ({ ts: String(e.ts), line: e.line })),
        actions_taken: [],
      },
    };

    try {
      // Signal the dashboard that a report is being generated, so the Analyst
      // panel can switch from "last report" → "generating".
      publishEvent({ type: 'report_started', incidentId });

      const result = await generateIncidentReport({
        apiKey,
        bundle,
        onPartial: (partial) => {
          publishEvent({ type: 'report_token', incidentId, partial });
        },
      });

      if (result.status === 'ready' && result.report) {
        await db
          .update(incidents)
          .set({
            classification: result.report.classification,
            timeline: result.report.timeline,
            remediation: result.report.remediation,
            executiveSummary: result.report.executive_summary,
            reportStatus: 'ready',
          })
          .where(eq(incidents.id, incidentId));

        if (result.report.suggested_ioc) {
          await persistSuggestedIoc({ incidentId, suggested: result.report.suggested_ioc });
        }

        publishEvent({ type: 'report_ready', incidentId });
      } else {
        await db
          .update(incidents)
          .set({ reportStatus: 'failed' })
          .where(eq(incidents.id, incidentId));
        publishEvent({ type: 'report_failed', incidentId, error: result.errorMessage });
      }
    } finally {
      this.reportInFlight.delete(incidentId);
    }
  }

  stop(): void {
    for (const r of this.runtimes.values()) r.subscriber.abort();
  }
}
