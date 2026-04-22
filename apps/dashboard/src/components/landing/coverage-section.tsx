"use client";

import { Reveal, RevealStagger, RevealItem } from "./reveal";
import { AnimatedCounter } from "./animated-counter";

const PILLARS = [
  {
    num: "01",
    title: "Real-time detection",
    lead: "Pattern-matched at log-stream speed.",
    body: "Six attack categories in a curated library. Regex-first; no analyst cost on the hot path.",
  },
  {
    num: "02",
    title: "Reversible containment",
    lead: "Scale-to-zero fires automatically.",
    body: "Rollback when a healthy prior deploy exists. Destructive actions wait on human approval.",
  },
  {
    num: "03",
    title: "Automated reports",
    lead: "Analysis runs only on confirmed incidents.",
    body: "Structured output, bounded context. Every report suggests one new indicator to learn.",
  },
];

const STATS: Array<{
  label: string;
  value: number;
  prefix?: string;
  suffix?: string;
  staticValue?: string;
}> = [
  { label: "Detection window", value: 30, prefix: "<", suffix: "s" },
  { label: "Attack categories", value: 6 },
  { label: "Hot-path cost", value: 0, staticValue: "0 LLM" },
  { label: "Containment fire", value: 2, suffix: "s" },
];

const WATCHLIST = [
  "RCE probe",
  "Malware deploy",
  "Secret exposure",
  "Brute force",
  "SQL injection",
  "Scanner probe",
];

export function CoverageSection() {
  return (
    <section id="coverage" className="border-b border-border">
      <div className="mx-auto max-w-7xl px-6 py-24">
        {/* Header */}
        <Reveal>
          <div className="mb-12 grid grid-cols-1 gap-8 border-b border-border pb-12 lg:grid-cols-[1fr_1.2fr] lg:items-end">
            <div>
              <div className="type-caption text-muted-foreground">Complete coverage</div>
              <h2 className="mt-2 type-display-lg text-foreground">
                Right signals.{" "}
                <span className="font-editorial italic">Right response.</span>
              </h2>
            </div>
            <p className="type-body-lg text-muted-foreground">
              Shield covers the full lifecycle &mdash; from runtime log detection to reversible
              containment to structured incident analysis &mdash; all on BuildWithLocus primitives.
            </p>
          </div>
        </Reveal>

        {/* 3 Pillars */}
        <RevealStagger stagger={0.1} className="grid grid-cols-1 md:grid-cols-3">
          {PILLARS.map((p, i) => (
            <RevealItem key={p.title}>
              <div
                className={`flex h-full flex-col gap-5 py-10 ${
                  i > 0 ? "border-t border-border md:border-l md:border-t-0" : ""
                } ${i > 0 ? "md:pl-10" : ""} ${i < PILLARS.length - 1 ? "md:pr-10" : ""}`}
              >
                <div className="flex items-center gap-3">
                  <span className="type-mono text-xs text-primary">{p.num}</span>
                  <span className="h-px w-10 bg-primary/60" />
                </div>
                <h3 className="type-heading text-foreground md:text-2xl">{p.title}</h3>
                <p className="type-body leading-relaxed">
                  <span className="text-foreground">{p.lead}</span>{" "}
                  <span className="text-muted-foreground">{p.body}</span>
                </p>
              </div>
            </RevealItem>
          ))}
        </RevealStagger>

        {/* Transition label into the measurable block */}
        <Reveal delay={0.2}>
          <div className="mt-12 flex items-end justify-between gap-8 border-t border-border pt-12">
            <div>
              <div className="type-caption text-muted-foreground">The shape of it</div>
              <h3 className="mt-2 type-display-sm text-foreground md:text-3xl">
                Measurable <span className="font-editorial italic">by design.</span>
              </h3>
            </div>
          </div>
        </Reveal>

        {/* 4 stat tiles */}
        <Reveal delay={0.3}>
          <div className="mt-6 grid grid-cols-2 border border-border md:grid-cols-4">
            {STATS.map((s, i) => (
              <div
                key={s.label}
                className={`flex flex-col items-center justify-center gap-2 px-6 py-10 text-center ${
                  i < 3 ? "border-r border-border" : ""
                } ${i >= 2 ? "border-t border-border md:border-t-0" : ""}`}
              >
                <div className="type-display-lg text-foreground">
                  <AnimatedCounter
                    value={s.value}
                    prefix={s.prefix}
                    suffix={s.suffix}
                    staticValue={s.staticValue}
                  />
                </div>
                <div className="type-caption text-muted-foreground">{s.label}</div>
              </div>
            ))}
          </div>
        </Reveal>

        {/* Watchlist footer */}
        <Reveal delay={0.4}>
          <div className="mt-10 flex flex-wrap items-center gap-x-5 gap-y-3">
            <span className="type-caption text-muted-foreground">Watching for</span>
            {WATCHLIST.map((c, i) => (
              <span key={c} className="flex items-center gap-5">
                {i > 0 ? <span className="h-1 w-1 rounded-full bg-primary/60" aria-hidden /> : null}
                <span className="type-body-sm text-foreground">{c}</span>
              </span>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
