"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Filter, Radio, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { HelperIcon } from "@/components/ui/helper-icon";
import { TooltipProvider } from "@/components/ui/tooltip";

type RawIncident = {
  id: string;
  severity: string;
  service_name?: string;
  serviceName?: string;
  openedAt?: string;
  opened_at?: string;
  primaryCategory?: string | null;
  category?: string;
  classification?: { category?: string; ioc_category?: string; attack_type?: string } | null;
  reportStatus?: string;
  report_status?: string;
  status?: string;
  executiveSummary?: string | null;
  executive_summary?: string | null;
};

type Row = {
  id: string;
  severity: "critical" | "high" | "medium" | "low" | "info" | "exposure";
  service: string;
  category: string;
  title: string;
  openedAt: string;
  status: string;
  reportStatus: string;
};

const SEV_CHIP: Record<string, string> = {
  critical: "bg-destructive/15 text-destructive border-destructive/40",
  exposure: "bg-destructive/15 text-destructive border-destructive/40",
  high: "bg-amber-500/12 text-amber-400 border-amber-500/40",
  medium: "bg-yellow-500/10 text-yellow-300 border-yellow-500/35",
  low: "bg-muted/30 text-muted-foreground border-border",
  info: "bg-muted/30 text-muted-foreground border-border",
};

const SEV_LABEL: Record<string, string> = {
  critical: "CRIT",
  exposure: "EXP",
  high: "HIGH",
  medium: "MED",
  low: "LOW",
  info: "INFO",
};

const FILTERS: Array<{ id: string; label: string }> = [
  { id: "all", label: "All" },
  { id: "critical", label: "Critical" },
  { id: "high", label: "High" },
  { id: "medium", label: "Medium" },
  { id: "low", label: "Low" },
  { id: "open", label: "Open" },
];

function timeAgo(iso: string) {
  const ms = Date.now() - new Date(iso).getTime();
  if (ms < 0 || isNaN(ms)) return "—";
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}

function shortCategory(raw: string) {
  return raw
    .replace(/_/g, " ")
    .replace(/\bprobe\b/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function normalize(i: RawIncident): Row {
  const openedAt = i.openedAt ?? i.opened_at ?? new Date().toISOString();
  const category =
    i.primaryCategory ??
    i.category ??
    i.classification?.category ??
    i.classification?.ioc_category ??
    "—";
  const title =
    i.classification?.attack_type ??
    i.executiveSummary ??
    i.executive_summary ??
    "Incident";
  return {
    id: i.id,
    severity: (i.severity || "low").toLowerCase() as Row["severity"],
    service: i.service_name ?? i.serviceName ?? "—",
    category: shortCategory(String(category)),
    title: String(title).slice(0, 180),
    openedAt,
    status: (i.status ?? "open").toLowerCase(),
    reportStatus: i.reportStatus ?? i.report_status ?? "pending",
  };
}

export function IncidentsTable({
  initial,
  defaultFilter = "all",
}: {
  initial: RawIncident[];
  defaultFilter?: string;
}) {
  const [rows, setRows] = useState<Row[]>(() => initial.map(normalize));
  const [connected, setConnected] = useState(false);
  const [filter, setFilter] = useState<string>(defaultFilter);
  const [, setTick] = useState(0);

  async function refresh() {
    try {
      const r = await fetch("/api/agent/api/incidents", { cache: "no-store" });
      if (!r.ok) return;
      const data = (await r.json()) as { incidents: RawIncident[] };
      setRows((data.incidents ?? []).map(normalize));
    } catch {}
  }

  useEffect(() => {
    const es = new EventSource("/api/agent/api/stream");
    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);
    es.onmessage = (e) => {
      try {
        const ev = JSON.parse(e.data);
        if (
          ev?.type === "incident_opened" ||
          ev?.type === "incident_updated" ||
          ev?.type === "report_ready"
        ) {
          refresh();
        }
      } catch {}
    };
    const id = setInterval(() => setTick((x) => x + 1), 15000);
    return () => {
      es.close();
      clearInterval(id);
    };
  }, []);

  const filtered = useMemo(() => {
    const sorted = [...rows].sort(
      (a, b) => new Date(b.openedAt).getTime() - new Date(a.openedAt).getTime(),
    );
    if (filter === "all") return sorted;
    if (filter === "open") return sorted.filter((r) => r.status === "open" || r.status === "contained");
    if (filter === "critical") return sorted.filter((r) => r.severity === "critical" || r.severity === "exposure");
    return sorted.filter((r) => r.severity === filter);
  }, [rows, filter]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: rows.length, open: 0, critical: 0, high: 0, medium: 0, low: 0 };
    for (const r of rows) {
      if (r.status === "open" || r.status === "contained") c.open++;
      if (r.severity === "critical" || r.severity === "exposure") c.critical++;
      else if (r.severity === "high") c.high++;
      else if (r.severity === "medium") c.medium++;
      else c.low++;
    }
    return c;
  }, [rows]);

  return (
    <TooltipProvider delay={350}>
    <section className="flex flex-col border border-border bg-card/40">
      <header className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
        <Filter className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.75} />
        <div className="flex flex-wrap items-center gap-1">
          {FILTERS.map((f) => {
            const count = counts[f.id] ?? 0;
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={cn(
                  "inline-flex h-6 items-center gap-1.5 border px-2 text-[11px] tabular-nums transition-colors",
                  active
                    ? "border-primary/60 bg-primary/10 text-foreground"
                    : "border-border bg-background text-muted-foreground hover:text-foreground",
                )}
              >
                <span>{f.label}</span>
                <span className={cn(active ? "text-primary" : "text-muted-foreground/70")}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
        <div className="ml-auto flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Radio
            className={connected ? "h-3 w-3 text-primary" : "h-3 w-3 text-muted-foreground/60"}
            strokeWidth={2}
          />
          <span>{connected ? "live" : "offline"}</span>
        </div>
      </header>

      <div className="grid grid-cols-[56px_1fr_180px_130px_70px_80px] items-center gap-3 border-b border-border/60 px-3 py-1.5 text-[10.5px] uppercase tracking-wider text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          Sev
          <HelperIcon label="Severity">
            How dangerous Shield judges this incident.
            <br />
            <b>CRIT / EXP</b> — credential leak or active RCE.
            <br />
            <b>HIGH</b> — confirmed exploit pattern.
            <br />
            <b>MED</b> — reconnaissance or probe bursts.
            <br />
            <b>LOW / INFO</b> — signal-only, no action.
          </HelperIcon>
        </span>
        <span>Incident</span>
        <span>Service</span>
        <span className="inline-flex items-center gap-1">
          Category
          <HelperIcon label="IOC category">
            The Indicator-of-Compromise family that matched: <b>scanner</b>, <b>rce</b>,
            <b> secret exposure</b>, <b>brute force</b>, <b>malware</b>, or <b>sqli</b>.
          </HelperIcon>
        </span>
        <span className="text-right">Age</span>
        <span className="inline-flex items-center justify-end gap-1 text-right">
          Status
          <HelperIcon label="Status" side="left">
            <b>open</b> — active, under detection.
            <br />
            <b>contained</b> — response action taken, watching for recurrence.
            <br />
            <b>recovered</b> — rebuilt/restored to healthy.
            <br />
            <b>resolved / dismissed</b> — closed out.
          </HelperIcon>
        </span>
      </div>

      <div>
        {filtered.length === 0 ? (
          <EmptyState hasRows={rows.length > 0} />
        ) : (
          <ul>
            <AnimatePresence initial={false}>
              {filtered.map((row) => (
                <motion.li
                  key={row.id}
                  layout
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                >
                  <Link
                    href={`/incidents/${row.id}`}
                    className="grid grid-cols-[56px_1fr_180px_130px_70px_80px] items-center gap-3 border-b border-border/40 px-3 py-2 text-[12.5px] transition-colors hover:bg-primary/5"
                  >
                    <span>
                      <span
                        className={cn(
                          "inline-flex h-5 items-center border px-1.5 text-[10px] font-medium tabular-nums",
                          SEV_CHIP[row.severity] ?? SEV_CHIP.low,
                        )}
                      >
                        {SEV_LABEL[row.severity] ?? row.severity.toUpperCase()}
                      </span>
                    </span>
                    <span className="truncate text-foreground">{row.title}</span>
                    <span className="truncate font-mono text-[11.5px] text-muted-foreground">
                      {row.service}
                    </span>
                    <span className="truncate text-muted-foreground">{row.category}</span>
                    <span className="text-right font-mono tabular-nums text-muted-foreground">
                      {timeAgo(row.openedAt)}
                    </span>
                    <span className="text-right text-[10.5px] tabular-nums text-muted-foreground">
                      {row.status}
                    </span>
                  </Link>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </div>
    </section>
    </TooltipProvider>
  );
}

function EmptyState({ hasRows }: { hasRows: boolean }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
      <div className="flex h-8 w-8 items-center justify-center border border-border bg-background text-primary">
        <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
      </div>
      <div className="text-[12.5px] text-foreground">
        {hasRows ? "No incidents match this filter" : "All clear"}
      </div>
      <div className="max-w-xs text-[11.5px] text-muted-foreground">
        {hasRows
          ? "Try a different filter — incidents may exist at other severity levels."
          : "No incidents detected. Head to Command Center and fire a simulation."}
      </div>
    </div>
  );
}
