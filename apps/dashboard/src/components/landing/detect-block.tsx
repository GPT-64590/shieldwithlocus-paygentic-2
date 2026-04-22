"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Eye, Zap, Gauge } from "lucide-react";
import { WindowFrame } from "./window-frame";
import { Reveal } from "./reveal";

const POINTS = [
  {
    icon: Eye,
    title: "Observability",
    body: "Every matched line is captured with timestamp, category, and IOC id. Browse incidents or export to Markdown.",
  },
  {
    icon: Zap,
    title: "Compiled once, matched everywhere",
    body: "One composite alternation per category, applied per line. Zero analyst cost on the hot path.",
  },
  {
    icon: Gauge,
    title: "Sliding-window severity",
    body: "Sixty-second windows with category-specific thresholds and monotonic per-incident severity.",
  },
];

type Incident = {
  sev: string;
  cls: string;
  msg: string;
  service: string;
};

const INCIDENT_POOL: Incident[] = [
  {
    sev: "CRITICAL",
    cls: "bg-destructive/30 text-destructive border border-destructive/60",
    msg: "Malware payload fetch detected — scale-to-zero fired.",
    service: "demo-target",
  },
  {
    sev: "HIGH",
    cls: "bg-destructive/20 text-destructive",
    msg: "RCE probe frequency exceeded threshold (≥3 in 60s).",
    service: "demo-target",
  },
  {
    sev: "MEDIUM",
    cls: "bg-[#facc15]/15 text-[#facc15]",
    msg: "SQL UNION injection signature in query error.",
    service: "demo-target",
  },
  {
    sev: "LOW",
    cls: "bg-muted text-foreground",
    msg: "Scanner probe volume on /.env, /.git/config, /wp-admin.",
    service: "demo-target",
  },
  {
    sev: "EXPOSURE",
    cls: "bg-[#e8dfc4] text-[#0f0f10]",
    msg: "API key printed to stdout — rotation marked.",
    service: "demo-target",
  },
  {
    sev: "MEDIUM",
    cls: "bg-[#facc15]/15 text-[#facc15]",
    msg: "Auth brute force exceeded 50 failures in 60s.",
    service: "demo-target",
  },
];

function useCycling<T>(pool: T[], intervalMs = 2600, windowSize = 4): T[] {
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setOffset((o) => (o + 1) % pool.length), intervalMs);
    return () => clearInterval(id);
  }, [pool.length, intervalMs]);
  return Array.from({ length: windowSize }, (_, i) => pool[(offset + i) % pool.length]!);
}

export function DetectBlock() {
  const visible = useCycling(INCIDENT_POOL, 2800, 4);

  return (
    <section id="detect" className="border-b border-border">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-12 px-6 py-24 lg:grid-cols-[1.25fr_1fr]">
        <Reveal>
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
              <div className="mt-4 min-h-[260px] space-y-2">
                <AnimatePresence mode="popLayout" initial={false}>
                  {visible.map((row, i) => (
                    <motion.div
                      layout
                      key={`${row.sev}-${row.msg}-${i}`}
                      initial={{ opacity: 0, y: -8, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, x: 40 }}
                      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                      className="flex items-start gap-3 border border-border bg-card p-3"
                    >
                      <span
                        className={`rounded-full px-2 py-0.5 type-caption tracking-wider ${row.cls}`}
                      >
                        {row.sev}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="type-body-sm text-foreground">{row.msg}</div>
                        <div className="type-mono text-xs text-muted-foreground">
                          {row.service} &middot;{" "}
                          {new Date(Date.now() - i * 60_000).toLocaleTimeString()}
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </div>
          </WindowFrame>
        </Reveal>

        <Reveal delay={0.15}>
          <div className="space-y-8 lg:py-4">
            <div>
              <div className="type-caption text-muted-foreground">Detection</div>
              <h2 className="mt-2 type-display-lg text-foreground">
                Read every log line.{" "}
                <span className="font-editorial italic">Score</span> in milliseconds.
              </h2>
              <p className="mt-4 type-body-lg text-muted-foreground">
                Shield watches live log streams, matches against a curated indicator library, and
                opens incidents only when severity crosses a category threshold.
              </p>
            </div>
            <ul className="space-y-6">
              {POINTS.map((p) => (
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
        </Reveal>
      </div>
    </section>
  );
}
