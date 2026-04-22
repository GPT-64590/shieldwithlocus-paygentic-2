import { Sparkles, ListChecks, Rocket } from "lucide-react";
import { WindowFrame } from "./window-frame";
import { Reveal } from "./reveal";

const POINTS = [
  {
    icon: Sparkles,
    title: "Structured analysis",
    body: "JSON output via schema validation. One call per confirmed incident, not per log line.",
  },
  {
    icon: ListChecks,
    title: "Remediation checklist",
    body: "Immediate, short-term, and preventive buckets. Copy as Markdown. Export as your post-mortem of record.",
  },
  {
    icon: Rocket,
    title: "Learning library",
    body: "Every report suggests one new indicator. Approve to add it. Your detection coverage grows per incident.",
  },
];

export function ReportBlock() {
  return (
    <section id="report" className="border-b border-border">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-12 px-6 py-24 lg:grid-cols-[1.25fr_1fr]">
        <Reveal>
          <WindowFrame title="incidents/01h9m2 — Incident report" variant="browser">
            <div className="bg-background">
              <div className="border-b border-border px-5 py-3">
                <div className="type-caption text-muted-foreground">Incident report &middot; generated 2s ago</div>
                <div className="type-heading mt-0.5 text-foreground">Botnet RCE probe campaign</div>
              </div>
              <div className="space-y-4 p-5">
                <div>
                  <div className="type-caption text-muted-foreground">Classification</div>
                  <div className="mt-1 type-body-sm text-foreground">
                    Mirai-family commodity botnet scanning for Log4Shell and shell injection.
                    Likely pre-exploitation reconnaissance; no successful execution observed.
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                      Confirm scale-to-zero held &mdash; no outbound traffic on monitor.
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
        </Reveal>

        <Reveal delay={0.12}>
          <div className="space-y-8 lg:py-4">
            <div>
              <div className="type-caption text-muted-foreground">Reporting</div>
              <h2 className="mt-2 type-display-lg text-foreground">
                Post-mortems{" "}
                <span className="font-editorial italic">write themselves.</span>
              </h2>
              <p className="mt-4 type-body-lg text-muted-foreground">
                Every confirmed incident gets a structured report: classification, timeline,
                remediation checklist, and a suggested new indicator.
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
