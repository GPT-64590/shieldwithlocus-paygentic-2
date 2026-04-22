"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { cn } from "@/lib/utils";
import {
  Brain,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  XCircle,
  Clock,
  Loader2,
  Radio,
  X,
} from "lucide-react";
import { HelperIcon } from "@/components/ui/helper-icon";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  notifyReportEnded,
  notifyReportStarted,
  useAttackStatus,
} from "@/lib/attack-events";

type Classification = {
  attack_type?: string;
  confidence?: "high" | "medium" | "low";
  likely_source?: string;
  impact_assessment?: string;
};

type TimelineEntry = { ts?: string; event?: string };

type Remediation = {
  immediate?: string[];
  short_term?: string[];
  preventive?: string[];
};

type PartialReport = {
  classification?: Classification;
  timeline?: TimelineEntry[];
  remediation?: Remediation;
  executive_summary?: string;
};

type State =
  | { kind: "idle" }
  | { kind: "awaiting"; label: string; startedAt: number }
  | { kind: "streaming"; incidentId: string; report: PartialReport; startedAt: number }
  | {
      kind: "ready";
      incidentId: string;
      report: PartialReport;
      completedAt: number;
    }
  | { kind: "failed"; incidentId: string; error?: string }
  | { kind: "rate_limited"; incidentId: string };

// Shape returned by /api/incidents — just the fields we need for hydration.
type ApiIncident = {
  id: string;
  reportStatus?: string;
  report_status?: string;
  classification?: Classification | null;
  timeline?: TimelineEntry[] | null;
  remediation?: Remediation | null;
  executiveSummary?: string | null;
  executive_summary?: string | null;
  openedAt?: string;
  opened_at?: string;
};

function toReport(i: ApiIncident): PartialReport {
  return {
    classification: i.classification ?? undefined,
    timeline: i.timeline ?? undefined,
    remediation: i.remediation ?? undefined,
    executive_summary: i.executiveSummary ?? i.executive_summary ?? undefined,
  };
}

const RECENT_REPORT_HYDRATION_WINDOW_MS = 5 * 60 * 1000;

export function AnalystPanel({ defaultHeight = 220 }: { defaultHeight?: number }) {
  const [state, setState] = useState<State>({ kind: "idle" });
  const [collapsed, setCollapsed] = useState(false);
  const [connected, setConnected] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const attack = useAttackStatus();
  const wasFiring = useRef(false);

  // On mount, hydrate from the most-recent persisted incident ONLY if it
  // finished within the last 5 minutes — otherwise the panel shows a stale
  // report for anyone who opens the dashboard without firing an attack. Old
  // reports are still accessible from /incidents/:id; this panel is for the
  // active workflow.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const r = await fetch("/api/agent/api/incidents", { cache: "no-store" });
        if (!r.ok) return;
        const data = (await r.json()) as { incidents: ApiIncident[] };
        if (cancelled) return;
        const latest = (data.incidents ?? [])[0];
        if (!latest) return;
        const status = latest.reportStatus ?? latest.report_status;
        const openedAt = new Date(latest.openedAt ?? latest.opened_at ?? 0).getTime();
        const fresh = Date.now() - openedAt < RECENT_REPORT_HYDRATION_WINDOW_MS;
        if (!fresh) return;
        if (status === "ready") {
          setState({
            kind: "ready",
            incidentId: latest.id,
            report: toReport(latest),
            completedAt: openedAt || Date.now(),
          });
        } else if (status === "failed") {
          setState({ kind: "failed", incidentId: latest.id });
        } else if (status === "rate_limited") {
          setState({ kind: "rate_limited", incidentId: latest.id });
        }
      } catch {
        // offline — idle state is fine
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // When a new attack fires (firing transitions false → true), clear any stale
  // ready/failed report and show an "awaiting" banner. report_started from SSE
  // then transitions to streaming. This closes the UX gap where the previous
  // report sat visible until the first token landed 1-3s later.
  useEffect(() => {
    if (attack.firing && !wasFiring.current) {
      setState({
        kind: "awaiting",
        label: attack.label,
        startedAt: Date.now(),
      });
    }
    wasFiring.current = attack.firing;
  }, [attack.firing, attack.label]);

  useEffect(() => {
    const es = new EventSource("/api/agent/api/stream");
    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);
    es.onmessage = (e) => {
      try {
        const ev = JSON.parse(e.data) as {
          type?: string;
          incidentId?: string;
          partial?: PartialReport;
          error?: string;
        };
        if (!ev?.type) return;

        if (ev.type === "report_started" && ev.incidentId) {
          notifyReportStarted();
          setState({
            kind: "streaming",
            incidentId: ev.incidentId,
            report: {},
            startedAt: Date.now(),
          });
          return;
        }

        if (ev.type === "report_token" && ev.incidentId && ev.partial) {
          setState((prev) => {
            // Only absorb tokens for the currently-streaming incident.
            if (prev.kind !== "streaming" || prev.incidentId !== ev.incidentId) {
              return {
                kind: "streaming",
                incidentId: ev.incidentId!,
                report: ev.partial!,
                startedAt: Date.now(),
              };
            }
            return { ...prev, report: ev.partial! };
          });
          return;
        }

        if (ev.type === "report_ready" && ev.incidentId) {
          notifyReportEnded();
          setState((prev) => ({
            kind: "ready",
            incidentId: ev.incidentId!,
            report: prev.kind === "streaming" ? prev.report : {},
            completedAt: Date.now(),
          }));
          return;
        }

        if (ev.type === "report_failed" && ev.incidentId) {
          notifyReportEnded();
          setState({
            kind: "failed",
            incidentId: ev.incidentId,
            error: ev.error,
          });
          return;
        }

        if (ev.type === "report_rate_limited" && ev.incidentId) {
          notifyReportEnded({ rateLimited: true });
          setState({ kind: "rate_limited", incidentId: ev.incidentId });
          return;
        }
      } catch {}
    };
    return () => es.close();
  }, []);

  // Auto-scroll as content streams in
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [state]);

  return (
    <TooltipProvider delay={350}>
      <section
        className={cn(
          "flex flex-col border border-border bg-[#0a0a0b]",
          collapsed && "h-9",
        )}
        style={{ height: collapsed ? 36 : defaultHeight }}
      >
        <header className="flex h-9 shrink-0 items-center gap-2 border-b border-border px-2.5">
          <Brain className="h-3.5 w-3.5 text-primary" strokeWidth={1.75} />
          <span className="inline-flex items-center gap-1 type-caption text-muted-foreground">
            AI analyst
            <HelperIcon label="AI analyst">
              Shield&rsquo;s analyst model streams a structured report for each
              incident &mdash; <b>classification</b>, <b>timeline</b>,
              <b> remediation steps</b>, and an <b>executive summary</b>. Fields
              appear as the model fills them in, so you see the analysis form in
              real time.
            </HelperIcon>
          </span>

          <StatusBadge state={state} />

          <div className="flex-1" />

          {(state.kind === "ready" ||
            state.kind === "failed" ||
            state.kind === "rate_limited") && (
            <button
              type="button"
              onClick={() => setState({ kind: "idle" })}
              aria-label="Dismiss report"
              title="Dismiss — return to waiting state"
              className="inline-flex h-6 items-center gap-1 border border-border/60 px-1.5 text-[10.5px] text-muted-foreground transition-colors hover:border-border hover:text-foreground"
            >
              <X className="h-3 w-3" strokeWidth={2} />
              <span>Dismiss</span>
            </button>
          )}

          <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <Radio
              className={connected ? "h-3 w-3 text-primary" : "h-3 w-3 text-muted-foreground/60"}
              strokeWidth={2}
            />
            <span>{connected ? "live" : "offline"}</span>
          </div>

          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand" : "Collapse"}
            title={collapsed ? "Expand" : "Collapse"}
            className="inline-flex h-6 w-6 items-center justify-center text-muted-foreground hover:text-foreground"
          >
            {collapsed ? (
              <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.75} />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.75} />
            )}
          </button>
        </header>

        {!collapsed && (
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-2.5 font-mono text-[11.5px] leading-[1.6] text-[#c8c8c8]"
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={state.kind}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
              >
                {state.kind === "idle" ? (
                  <IdleEmpty />
                ) : state.kind === "awaiting" ? (
                  <AwaitingAnalysis label={state.label} />
                ) : (
                  <ReportBody state={state} />
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        )}
      </section>
    </TooltipProvider>
  );
}

function StatusBadge({ state }: { state: State }) {
  if (state.kind === "awaiting") {
    return (
      <div className="ml-2 inline-flex items-center gap-1.5 border border-primary/30 bg-primary/5 px-1.5 py-0.5 text-[10.5px] text-primary/90">
        <Loader2 className="h-3 w-3 animate-spin" strokeWidth={2} />
        <span className="font-medium">awaiting detection…</span>
      </div>
    );
  }
  if (state.kind === "streaming") {
    return (
      <div className="ml-2 inline-flex items-center gap-1.5 border border-primary/40 bg-primary/10 px-1.5 py-0.5 text-[10.5px] text-primary">
        <motion.span
          className="h-1.5 w-1.5 rounded-full bg-primary"
          animate={{ opacity: [1, 0.3, 1] }}
          transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
        />
        <span className="font-medium">analyzing…</span>
      </div>
    );
  }
  if (state.kind === "ready") {
    return (
      <div className="ml-2 inline-flex items-center gap-1 border border-emerald-500/40 bg-emerald-500/10 px-1.5 py-0.5 text-[10.5px] text-emerald-400">
        <CheckCircle2 className="h-3 w-3" strokeWidth={2} />
        <span>ready</span>
      </div>
    );
  }
  if (state.kind === "failed") {
    return (
      <div className="ml-2 inline-flex items-center gap-1 border border-destructive/40 bg-destructive/10 px-1.5 py-0.5 text-[10.5px] text-destructive">
        <XCircle className="h-3 w-3" strokeWidth={2} />
        <span>failed</span>
      </div>
    );
  }
  if (state.kind === "rate_limited") {
    return (
      <div className="ml-2 inline-flex items-center gap-1 border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-[10.5px] text-amber-400">
        <Clock className="h-3 w-3" strokeWidth={2} />
        <span>rate-limited</span>
      </div>
    );
  }
  return null;
}

function IdleEmpty() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 py-6 text-center">
      <div className="text-[11px] text-muted-foreground">
        Waiting for an incident on{" "}
        <code className="font-mono text-foreground/80">shield-demo-vulnerable</code>
      </div>
      <div className="max-w-sm text-[10.5px] text-muted-foreground/60 leading-relaxed">
        Pick a Simulate attack above and the AI analyst will stream a live report:
        attack classification, timeline, remediation steps, and an executive summary.
        Full analysis typically lands in <b>15–40s</b> after the attack fires.
      </div>
    </div>
  );
}

function AwaitingAnalysis({ label }: { label: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 py-6 text-center">
      <div className="inline-flex items-center gap-2 text-[11px] text-foreground/90">
        <Loader2 className="h-3 w-3 animate-spin text-primary" strokeWidth={2} />
        <span>
          Firing <b className="text-primary">{label}</b> at a live BuildWithLocus
          service …
        </span>
      </div>
      <div className="max-w-md text-[10.5px] text-muted-foreground/70 leading-relaxed">
        An attacker service on Locus is hitting the real{" "}
        <code className="font-mono text-foreground/70">shield-demo-vulnerable</code>{" "}
        deployment &mdash; no mocks, no replay. The agent is tailing its live
        log stream, and the AI analyst will begin streaming as soon as the
        first IOC lands. Full end-to-end usually lands in{" "}
        <b className="text-foreground/80">20&ndash;45 seconds</b> &mdash; the
        attack burst takes a few seconds, Gemini generation adds the rest.
        Hold tight.
      </div>
    </div>
  );
}

function ReportBody({
  state,
}: {
  state: Extract<State, { kind: "streaming" | "ready" | "failed" | "rate_limited" }>;
}) {
  if (state.kind === "failed") {
    return (
      <div className="space-y-2 text-[11.5px]">
        <div className="text-destructive">
          Analyst failed{state.error ? `: ${state.error}` : ""}
        </div>
        <div className="text-muted-foreground">
          The incident is recorded; remediation and classification are not yet
          available. Retry will happen on the next detection.
        </div>
      </div>
    );
  }

  if (state.kind === "rate_limited") {
    return (
      <div className="space-y-2 text-[11.5px]">
        <div className="text-amber-400">
          AI analyst rate-limited (60 reports / hour).
        </div>
        <div className="text-muted-foreground">
          The incident is recorded and detection kept running. The analyst will
          resume generating reports as the hourly window rolls over.
        </div>
      </div>
    );
  }

  const r = state.report;
  const streaming = state.kind === "streaming";

  return (
    <div className="space-y-3">
      {streaming && (
        <div className="border border-primary/30 bg-primary/5 px-2 py-1.5 text-[10.5px] leading-relaxed text-foreground/80">
          Streaming live from the AI analyst. Each section fills in as the model
          generates it — no stop-the-world spinner, no all-or-nothing wait.
        </div>
      )}
      <Section title="Classification">
        {r.classification ? (
          <div className="space-y-1">
            {r.classification.attack_type && (
              <div>
                <KV k="attack_type" v={r.classification.attack_type} highlight />
              </div>
            )}
            {r.classification.confidence && (
              <KV k="confidence" v={r.classification.confidence} />
            )}
            {r.classification.likely_source && (
              <KV k="likely_source" v={r.classification.likely_source} />
            )}
            {r.classification.impact_assessment && (
              <KV k="impact" v={r.classification.impact_assessment} wrap />
            )}
          </div>
        ) : (
          <Pending streaming={streaming} />
        )}
      </Section>

      <Section title="Timeline">
        {r.timeline && r.timeline.length > 0 ? (
          <ol className="space-y-0.5">
            {r.timeline.map((t, i) => (
              <li key={i} className="flex items-baseline gap-2">
                <span className="tabular-nums text-muted-foreground/70">
                  {String(i + 1).padStart(2, "0")}
                </span>
                {t.ts && (
                  <span className="tabular-nums text-[10.5px] text-muted-foreground/70">
                    {t.ts}
                  </span>
                )}
                {t.event && <span className="text-[#dcdcdc]">{t.event}</span>}
              </li>
            ))}
          </ol>
        ) : (
          <Pending streaming={streaming} />
        )}
      </Section>

      <Section title="Remediation">
        {r.remediation ? (
          <div className="space-y-1.5">
            <RemBucket
              label="immediate"
              items={r.remediation.immediate}
              accent="text-destructive"
            />
            <RemBucket
              label="short_term"
              items={r.remediation.short_term}
              accent="text-amber-400"
            />
            <RemBucket
              label="preventive"
              items={r.remediation.preventive}
              accent="text-primary"
            />
          </div>
        ) : (
          <Pending streaming={streaming} />
        )}
      </Section>

      <Section title="Executive summary">
        {r.executive_summary ? (
          <p className="text-[#dcdcdc] whitespace-pre-wrap break-words">
            {r.executive_summary}
            {streaming && <Caret />}
          </p>
        ) : (
          <Pending streaming={streaming} />
        )}
      </Section>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-1 text-[10px] uppercase tracking-wider text-muted-foreground/80">
        [{title}]
      </div>
      <div>{children}</div>
    </div>
  );
}

function KV({
  k,
  v,
  highlight,
  wrap,
}: {
  k: string;
  v: string;
  highlight?: boolean;
  wrap?: boolean;
}) {
  return (
    <div className={cn("flex gap-2", wrap ? "items-baseline" : "items-center")}>
      <span className="shrink-0 text-muted-foreground/80">{k}:</span>
      <span
        className={cn(
          wrap ? "whitespace-pre-wrap break-words" : "truncate",
          highlight ? "text-primary" : "text-[#dcdcdc]",
        )}
      >
        {v}
      </span>
    </div>
  );
}

function RemBucket({
  label,
  items,
  accent,
}: {
  label: string;
  items?: string[];
  accent: string;
}) {
  if (!items || items.length === 0) {
    return (
      <div className="flex items-baseline gap-2 text-muted-foreground/60">
        <span>{label}:</span>
        <span>—</span>
      </div>
    );
  }
  return (
    <div>
      <div className={cn("text-[10.5px] uppercase tracking-wider", accent)}>
        {label}
      </div>
      <ul className="mt-0.5 space-y-0.5">
        {items.map((it, i) => (
          <li key={i} className="flex items-baseline gap-1.5 text-[#dcdcdc]">
            <span className="text-muted-foreground/60">&rsaquo;</span>
            <span className="break-words">{it}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Pending({ streaming }: { streaming?: boolean }) {
  return (
    <motion.span
      className="text-muted-foreground/70"
      animate={{ opacity: [0.3, 0.9, 0.3] }}
      transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
    >
      {streaming ? "— waiting on model —" : "— analyzing —"}
    </motion.span>
  );
}

function Caret() {
  return (
    <motion.span
      className="ml-0.5 inline-block w-[6px] align-middle text-primary"
      animate={{ opacity: [0, 1, 0] }}
      transition={{ duration: 0.9, repeat: Infinity, ease: "easeInOut" }}
    >
      ▍
    </motion.span>
  );
}
