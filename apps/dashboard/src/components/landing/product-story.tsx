"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useScroll } from "framer-motion";
import { Eye, Zap, Gauge, Clock, Undo, UserCheck, Sparkles, ListChecks, Rocket, type LucideIcon } from "lucide-react";
import { WindowFrame } from "./window-frame";

type Chapter = {
  id: string;
  label: string;
  kicker: string;
  title: React.ReactNode;
  blurb: string;
  points: Array<{ icon: LucideIcon; title: string; body: string }>;
  stage: React.ReactNode;
};

const INCIDENT_ROWS = [
  { sev: "CRITICAL", cls: "bg-destructive/30 text-destructive border border-destructive/60", msg: "Malware payload fetch detected — scale-to-zero fired.", time: "3:30 AM" },
  { sev: "HIGH", cls: "bg-destructive/20 text-destructive", msg: "RCE probe frequency exceeded threshold.", time: "3:29 AM" },
  { sev: "MEDIUM", cls: "bg-[#facc15]/15 text-[#facc15]", msg: "SQL UNION injection signature in query error.", time: "3:28 AM" },
  { sev: "LOW", cls: "bg-muted text-foreground", msg: "Scanner probe volume on /.env, /.git/config.", time: "3:27 AM" },
];

function DetectStage() {
  return (
    <WindowFrame title="shield.live — Detection stream" variant="browser">
      <div className="bg-background p-5">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div>
            <div className="type-caption text-muted-foreground">Live incidents</div>
            <div className="type-heading text-foreground">Detection stream</div>
          </div>
          <div className="inline-flex items-center gap-1.5 type-caption text-primary">
            <motion.span
              className="h-1.5 w-1.5 rounded-full bg-primary"
              animate={{ opacity: [1, 0.3, 1] }}
              transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
            />
            live
          </div>
        </div>
        <div className="mt-4 space-y-2">
          {INCIDENT_ROWS.map((row) => (
            <div
              key={row.msg}
              className="flex items-start gap-3 border border-border bg-card p-3"
            >
              <span className={`rounded-full px-2 py-0.5 type-caption tracking-wider ${row.cls}`}>
                {row.sev}
              </span>
              <div className="min-w-0 flex-1">
                <div className="type-body-sm text-foreground">{row.msg}</div>
                <div className="type-mono text-xs text-muted-foreground">
                  demo-target &middot; {row.time}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </WindowFrame>
  );
}

function ContainStage() {
  return (
    <WindowFrame title="response/contain.ts" variant="terminal">
      <pre className="type-mono overflow-x-auto bg-[#0d0d0e] p-5 text-xs leading-relaxed text-foreground">
{`// 1. Scale-to-zero — reversible, instant
await endpoints.scaleToZero(service.id);

// 2. Rollback if a healthy prior deploy exists
const { deployments } = await endpoints
  .listDeployments(service.id);
const prior = deployments.find(d => d.status === 'healthy');
if (prior) await endpoints.rollback(prior.id);

// 3. Audit every action — typed + traceable
await audit.write({
  incidentId,
  actionKind: 'scale_to_zero',
  actorKind: 'agent',
});`}
      </pre>
    </WindowFrame>
  );
}

function ReportStage() {
  return (
    <WindowFrame title="incidents/01h9m2 — Report" variant="browser">
      <div className="bg-background">
        <div className="border-b border-border px-5 py-3">
          <div className="type-caption text-muted-foreground">Incident report &middot; generated 2s ago</div>
          <div className="type-heading mt-0.5 text-foreground">Botnet RCE probe campaign</div>
        </div>
        <div className="space-y-4 p-5">
          <div>
            <div className="type-caption text-muted-foreground">Classification</div>
            <div className="mt-1 type-body-sm text-foreground">
              Mirai-family commodity botnet scanning for Log4Shell and shell injection. Likely
              pre-exploitation reconnaissance; no successful execution observed.
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="type-caption text-muted-foreground">Attack type</div>
              <div className="type-body-sm text-foreground">rce_probe + malware_deploy</div>
            </div>
            <div>
              <div className="type-caption text-muted-foreground">Confidence</div>
              <div className="type-body-sm text-foreground">High (9/10)</div>
            </div>
          </div>
          <div>
            <div className="type-caption text-muted-foreground mb-2">Immediate actions</div>
            <ul className="space-y-1.5 type-body-sm text-foreground">
              <li className="flex items-start gap-2">
                <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-primary" />
                Confirm scale-to-zero held — no outbound traffic on monitor.
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-primary" />
                Snapshot last 50 evidence lines for forensic review.
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-primary" />
                Rotate credentials present in matched stack traces.
              </li>
            </ul>
          </div>
        </div>
      </div>
    </WindowFrame>
  );
}

const CHAPTERS: Chapter[] = [
  {
    id: "detect",
    label: "01",
    kicker: "Detection",
    title: (
      <>
        Read every log line.
        <br />
        <span className="font-editorial italic">Score</span> in milliseconds.
      </>
    ),
    blurb: "Shield watches live log streams, matches against a curated indicator library, and opens incidents only when severity crosses a category threshold.",
    points: [
      { icon: Eye, title: "Observability", body: "Every matched line captured with timestamp, category, and IOC id." },
      { icon: Zap, title: "Compiled once", body: "One composite alternation per category. Zero analyst cost on the hot path." },
      { icon: Gauge, title: "Sliding severity", body: "60-second windows with category-specific thresholds." },
    ],
    stage: <DetectStage />,
  },
  {
    id: "contain",
    label: "02",
    kicker: "Containment",
    title: (
      <>
        Safety-first <span className="font-editorial italic">by construction.</span>
      </>
    ),
    blurb: "Automated response is limited to reversible moves. Anything that destroys forensic state requires a human on the button.",
    points: [
      { icon: Clock, title: "Scale-to-zero", body: "High-severity incidents park the container via the deploy API." },
      { icon: Undo, title: "Reversible", body: "Rollback to the last healthy deploy when one exists. No data loss." },
      { icon: UserCheck, title: "Human-gated", body: "Rebuild, rotation, teardown — all require explicit approval." },
    ],
    stage: <ContainStage />,
  },
  {
    id: "report",
    label: "03",
    kicker: "Reporting",
    title: (
      <>
        Post-mortems{" "}
        <span className="font-editorial italic">write themselves.</span>
      </>
    ),
    blurb: "Every confirmed incident gets a structured report: classification, timeline, remediation checklist, and a suggested new indicator.",
    points: [
      { icon: Sparkles, title: "Structured", body: "JSON output via schema validation. One call per incident." },
      { icon: ListChecks, title: "Checklist", body: "Immediate, short-term, preventive. Copy as Markdown." },
      { icon: Rocket, title: "Learning library", body: "Each report suggests one new indicator. Approve to add it." },
    ],
    stage: <ReportStage />,
  },
];

export function ProductStory() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end end"],
  });
  const [active, setActive] = useState(0);

  useEffect(() => {
    const unsubscribe = scrollYProgress.on("change", (v) => {
      const idx = Math.min(CHAPTERS.length - 1, Math.floor(v * CHAPTERS.length));
      setActive(idx);
    });
    return unsubscribe;
  }, [scrollYProgress]);

  return (
    <section
      ref={ref}
      id="detect"
      className="relative border-b border-border bg-background"
    >
      <div className="mx-auto max-w-7xl px-6">
        {/* Desktop: sticky split */}
        <div className="hidden lg:grid lg:grid-cols-[1fr_1fr] lg:gap-16">
          {/* Left column — sticky stage */}
          <div className="relative">
            <div className="sticky top-24 flex h-[calc(100vh-6rem)] flex-col justify-center">
              {/* Chapter indicator above stage */}
              <div className="mb-6 flex items-center gap-3">
                {CHAPTERS.map((c, i) => (
                  <div key={c.id} className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        const el = document.getElementById(`chapter-${c.id}`);
                        el?.scrollIntoView({ behavior: "smooth", block: "center" });
                      }}
                      className={`flex items-center gap-2 type-caption transition-colors ${
                        active === i ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <span
                        className={`inline-block h-1 transition-all ${
                          active === i ? "w-8 bg-primary" : "w-4 bg-border"
                        }`}
                      />
                      <span className="font-mono">{c.label}</span>
                      <span>{c.kicker}</span>
                    </button>
                  </div>
                ))}
              </div>

              {/* Stage with crossfade */}
              <div className="relative">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={CHAPTERS[active]!.id}
                    initial={{ opacity: 0, y: 16, filter: "blur(6px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    exit={{ opacity: 0, y: -16, filter: "blur(6px)" }}
                    transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  >
                    {CHAPTERS[active]!.stage}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>

          {/* Right column — chapter copy */}
          <div>
            {CHAPTERS.map((c, i) => (
              <div
                key={c.id}
                id={`chapter-${c.id}`}
                className="flex min-h-screen flex-col justify-center py-20"
              >
                <motion.div
                  animate={{ opacity: active === i ? 1 : 0.35 }}
                  transition={{ duration: 0.4 }}
                  className="space-y-8"
                >
                  <div className="space-y-3">
                    <div className="type-caption text-muted-foreground">
                      {c.label} &middot; {c.kicker}
                    </div>
                    <h2 className="type-display-lg text-foreground">{c.title}</h2>
                    <p className="max-w-xl type-body-lg text-muted-foreground">{c.blurb}</p>
                  </div>
                  <ul className="space-y-5">
                    {c.points.map((p) => (
                      <li key={p.title} className="flex gap-4">
                        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center border border-border bg-card text-primary">
                          <p.icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </div>
                        <div>
                          <div className="type-body text-foreground">{p.title}</div>
                          <div className="mt-1 type-body-sm leading-relaxed text-muted-foreground">
                            {p.body}
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </motion.div>
              </div>
            ))}
          </div>
        </div>

        {/* Mobile: flat stack */}
        <div className="space-y-20 py-16 lg:hidden">
          {CHAPTERS.map((c) => (
            <div key={c.id} id={c.id} className="space-y-8">
              <div className="space-y-3">
                <div className="type-caption text-muted-foreground">
                  {c.label} &middot; {c.kicker}
                </div>
                <h2 className="type-display-lg text-foreground">{c.title}</h2>
                <p className="type-body-lg text-muted-foreground">{c.blurb}</p>
              </div>
              <div>{c.stage}</div>
              <ul className="space-y-5">
                {c.points.map((p) => (
                  <li key={p.title} className="flex gap-4">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center border border-border bg-card text-primary">
                      <p.icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </div>
                    <div>
                      <div className="type-body text-foreground">{p.title}</div>
                      <div className="mt-1 type-body-sm leading-relaxed text-muted-foreground">
                        {p.body}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
