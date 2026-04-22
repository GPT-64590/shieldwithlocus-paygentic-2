"use client";

import Link from "next/link";
import type { Autonomy } from "@shield/shared";
import { cn } from "@/lib/utils";
import { AutonomyDial } from "./autonomy-dial";
import { HelperIcon } from "@/components/ui/helper-icon";
import { TooltipProvider } from "@/components/ui/tooltip";

export interface Row {
  id: string;
  name: string;
  autonomy: Autonomy;
  monitoring: boolean;
  locusServiceId: string;
  lastEventAt?: string | null;
  openIncidents: number;
  series7d: number[];
}

function timeAgo(iso?: string | null) {
  if (!iso) return "—";
  const ms = Date.now() - new Date(iso).getTime();
  if (ms < 0 || isNaN(ms)) return "—";
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export function ServiceTable({ rows }: { rows: Row[] }) {
  if (rows.length === 0) {
    return (
      <section className="border border-border bg-card/40 px-6 py-12 text-center">
        <p className="text-[13px] text-muted-foreground">
          No services connected yet. Connect a Locus workspace to start monitoring.
        </p>
        <Link
          href="/settings/connect-locus"
          className="mt-4 inline-flex h-8 items-center border border-primary bg-primary px-3 text-[12.5px] font-medium text-primary-foreground hover:bg-primary/90"
        >
          Connect a Locus workspace
        </Link>
      </section>
    );
  }

  return (
    <TooltipProvider delay={350}>
    <section className="border border-border bg-card/40">
      <div className="grid grid-cols-[1fr_110px_260px_110px_180px_140px] items-center gap-3 border-b border-border px-3 py-2 text-[10.5px] uppercase tracking-wider text-muted-foreground">
        <span>Service</span>
        <span className="inline-flex items-center gap-1">
          Status
          <HelperIcon label="Status">
            <b>Monitoring</b> = Shield is subscribed to this service&rsquo;s Locus SSE log
            stream. <b>Paused</b> = detection pipeline is off for this service.
          </HelperIcon>
        </span>
        <span className="inline-flex items-center gap-1">
          Autonomy
          <HelperIcon label="Autonomy level">
            How aggressively Shield responds when it detects an attack on this service.
            <br />
            <b>Observe</b> — alert only, never touch infra.
            <br />
            <b>Contain</b> — auto scale-to-zero + rollback on HIGH+.
            <br />
            <b>Recover</b> — Contain + auto rebuild on CRITICAL.
            <br />
            <b>Paranoid</b> — Recover + block redeploys until reviewed.
          </HelperIcon>
        </span>
        <span className="inline-flex items-center justify-end gap-1 text-right">
          Open incidents
          <HelperIcon label="Open incidents">
            Incidents on this service currently in <b>open</b> or <b>contained</b> state. Clears
            when an incident is resolved or dismissed.
          </HelperIcon>
        </span>
        <span className="inline-flex items-center gap-1">
          Incidents (7d)
          <HelperIcon label="7-day incidents">
            One bar per day, last 7 days. Height = incident count that day. Number on the right
            is the 7-day total.
          </HelperIcon>
        </span>
        <span className="inline-flex items-center justify-end gap-1 text-right">
          Last event
          <HelperIcon label="Last event" side="left">
            Timestamp of the most recent log line Shield received from this service&rsquo;s
            Locus SSE stream. <b>—</b> means we haven&rsquo;t seen one yet.
          </HelperIcon>
        </span>
      </div>
      <ul>
        {rows.map((s) => (
          <li
            key={s.id}
            className="grid grid-cols-[1fr_110px_260px_110px_180px_140px] items-center gap-3 border-b border-border/40 px-3 py-2.5 text-[12.5px]"
          >
            <div className="min-w-0">
              <div className="truncate text-foreground">{s.name}</div>
              <div className="truncate font-mono text-[10.5px] text-muted-foreground/80">
                {s.locusServiceId}
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5">
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  s.monitoring ? "bg-emerald-500" : "bg-muted-foreground/50",
                )}
              />
              <span className={s.monitoring ? "text-foreground" : "text-muted-foreground"}>
                {s.monitoring ? "Monitoring" : "Paused"}
              </span>
            </span>
            <AutonomyDial serviceId={s.id} value={s.autonomy} />
            <span
              className={cn(
                "text-right tabular-nums",
                s.openIncidents > 0 ? "text-destructive" : "text-muted-foreground",
              )}
            >
              {s.openIncidents}
            </span>
            <Sparkline data={s.series7d} />
            <span className="text-right font-mono text-[11px] text-muted-foreground">
              {timeAgo(s.lastEventAt)}
            </span>
          </li>
        ))}
      </ul>
    </section>
    </TooltipProvider>
  );
}

function Sparkline({ data }: { data: number[] }) {
  const w = 140;
  const h = 24;
  const max = Math.max(1, ...data);
  const step = data.length > 1 ? w / (data.length - 1) : w;

  const points = data
    .map((v, i) => {
      const x = i * step;
      const y = h - (v / max) * (h - 2) - 1;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const total = data.reduce((a, b) => a + b, 0);
  const empty = total === 0;

  return (
    <div className="flex items-center gap-2">
      <svg width={w} height={h} className="shrink-0" aria-hidden>
        {empty ? (
          <line
            x1={0}
            y1={h / 2}
            x2={w}
            y2={h / 2}
            stroke="currentColor"
            strokeWidth={1}
            className="text-border"
            strokeDasharray="2 3"
          />
        ) : (
          <>
            <polyline
              fill="none"
              stroke="currentColor"
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              points={points}
              className="text-primary"
            />
            <polyline
              fill="currentColor"
              stroke="none"
              points={`0,${h} ${points} ${w},${h}`}
              className="text-primary/15"
            />
          </>
        )}
      </svg>
      <span className="tabular-nums text-[11px] text-muted-foreground">{total}</span>
    </div>
  );
}
