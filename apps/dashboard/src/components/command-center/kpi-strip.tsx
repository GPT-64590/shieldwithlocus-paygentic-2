"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { HelperIcon } from "@/components/ui/helper-icon";
import { TooltipProvider } from "@/components/ui/tooltip";

export type SeverityCounts = {
  critical: number;
  high: number;
  medium: number;
  low: number;
};

export type KpiData = {
  severity: SeverityCounts;
  mttdMs: number | null;
  actionsAuto: number;
  actionsPending: number;
  servicesWatched: number;
  underAttack: number;
};

const SEV_STYLES = {
  critical: "bg-destructive/15 text-destructive border-destructive/40",
  high: "bg-amber-500/12 text-amber-400 border-amber-500/40",
  medium: "bg-yellow-500/10 text-yellow-400/90 border-yellow-500/35",
  low: "bg-muted/30 text-muted-foreground border-border",
} as const;

export function KpiStrip({ data }: { data: KpiData }) {
  const totalOpen =
    data.severity.critical + data.severity.high + data.severity.medium + data.severity.low;

  return (
    <TooltipProvider delay={350}>
      <div className="flex flex-wrap items-stretch gap-0 border border-border bg-card/40 text-[12.5px]">
        <div className="flex flex-1 flex-wrap items-center gap-1 border-r border-border px-3 py-2">
          <span className="type-caption mr-1 inline-flex items-center gap-1 text-muted-foreground">
            Open
            <HelperIcon label="Open incidents">
              Incidents currently in <b>open</b> or <b>contained</b> state — severity from{" "}
              <b>CRIT</b> to <b>LOW</b>. Click a chip to filter the incidents list.
            </HelperIcon>
          </span>
          <SevChip sev="critical" label="CRIT" count={data.severity.critical} />
          <SevChip sev="high" label="HIGH" count={data.severity.high} />
          <SevChip sev="medium" label="MED" count={data.severity.medium} />
          <SevChip sev="low" label="LOW" count={data.severity.low} />
          <span className="ml-1 text-muted-foreground">· {totalOpen} total</span>
        </div>

        <Metric
          label="MTTD"
          helper={
            <>
              <b>Mean Time To Detect</b> — milliseconds from the malicious log line appearing
              to Shield opening an incident. Lower is better.
            </>
          }
          value={data.mttdMs === null ? "—" : `${Math.round(data.mttdMs)}ms`}
          sub="detect latency"
        />

        <Metric
          label="Actions"
          helper={
            <>
              Response actions fired in the last 24h. <b>Auto</b> = executed by Shield under the
              service's autonomy policy. <b>Pending</b> = awaiting operator approval in Paranoid
              autonomy.
            </>
          }
          value={
            <span className="tabular-nums">
              <span className="text-foreground">{data.actionsAuto}</span>
              <span className="text-muted-foreground"> auto · </span>
              <span
                className={cn(
                  "text-foreground",
                  data.actionsPending > 0 && "text-amber-400",
                )}
              >
                {data.actionsPending}
              </span>
              <span className="text-muted-foreground"> pending</span>
            </span>
          }
          sub="response queue"
        />

        <Metric
          label="Services"
          helper={
            <>
              Number of Locus services Shield is subscribed to via SSE. <b>Under attack</b> counts
              services that had a new incident opened in the last 5 minutes.
            </>
          }
          value={
            <span className="tabular-nums">
              <span className="text-foreground">{data.servicesWatched}</span>
              <span className="text-muted-foreground"> watched</span>
              {data.underAttack > 0 && (
                <>
                  <span className="text-muted-foreground"> · </span>
                  <span className="text-destructive">{data.underAttack} under attack</span>
                </>
              )}
            </span>
          }
          sub="SSE streams"
          trailing
        />
      </div>
    </TooltipProvider>
  );
}

function SevChip({
  sev,
  label,
  count,
}: {
  sev: keyof typeof SEV_STYLES;
  label: string;
  count: number;
}) {
  const dim = count === 0;
  return (
    <Link
      href={`/incidents?severity=${sev}`}
      className={cn(
        "inline-flex h-6 items-center gap-1.5 border px-2 text-[11px] font-medium tabular-nums transition-opacity",
        SEV_STYLES[sev],
        dim && "opacity-40 hover:opacity-100",
      )}
      title={`${count} open ${sev} incidents`}
    >
      <span>{label}</span>
      <span>{count}</span>
    </Link>
  );
}

function Metric({
  label,
  helper,
  value,
  sub,
  trailing,
}: {
  label: string;
  helper?: React.ReactNode;
  value: React.ReactNode;
  sub: string;
  trailing?: boolean;
}) {
  return (
    <div className={cn("flex min-w-[160px] flex-col justify-center px-3 py-2", !trailing && "border-r border-border")}>
      <span className="type-caption inline-flex items-center gap-1 text-muted-foreground">
        {label}
        {helper && <HelperIcon label={label}>{helper}</HelperIcon>}
      </span>
      <span className="mt-0.5 text-foreground">{value}</span>
      <span className="text-[10.5px] text-muted-foreground">{sub}</span>
    </div>
  );
}
