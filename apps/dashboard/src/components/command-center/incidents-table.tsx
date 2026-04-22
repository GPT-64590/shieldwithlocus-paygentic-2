"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ShieldCheck, Radio } from "lucide-react";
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
  classification?: { category?: string; ioc_category?: string } | null;
  reportStatus?: string;
  report_status?: string;
  executiveSummary?: string | null;
  executive_summary?: string | null;
};

type Row = {
  id: string;
  severity: "critical" | "high" | "medium" | "low" | string;
  service: string;
  category: string;
  openedAt: string;
  status: string;
  summary: string | null;
};

const SEV_CHIP: Record<string, string> = {
  critical: "bg-destructive/15 text-destructive border-destructive/40",
  high: "bg-amber-500/12 text-amber-400 border-amber-500/40",
  medium: "bg-yellow-500/10 text-yellow-300 border-yellow-500/35",
  low: "bg-muted/30 text-muted-foreground border-border",
};

const SEV_LABEL: Record<string, string> = {
  critical: "CRIT",
  high: "HIGH",
  medium: "MED",
  low: "LOW",
};

function timeAgo(iso: string) {
  const ms = Date.now() - new Date(iso).getTime();
  if (ms < 0) return "now";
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
  return {
    id: i.id,
    severity: (i.severity || "low").toLowerCase(),
    service: i.service_name ?? i.serviceName ?? "—",
    category: shortCategory(String(category)),
    openedAt,
    status: i.reportStatus ?? i.report_status ?? "pending",
    summary: i.executiveSummary ?? i.executive_summary ?? null,
  };
}

export function IncidentsTable() {
  const [rows, setRows] = useState<Row[]>([]);
  const [connected, setConnected] = useState(false);
  const [, setTick] = useState(0);

  async function refresh() {
    try {
      const r = await fetch("/api/agent/api/incidents", { cache: "no-store" });
      if (!r.ok) return;
      const data = (await r.json()) as { incidents: RawIncident[] };
      setRows((data.incidents ?? []).map(normalize));
    } catch {
      // offline — keep last state
    }
  }

  useEffect(() => {
    refresh();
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
    // Re-render every 15s so timeAgo stays fresh
    const id = setInterval(() => setTick((x) => x + 1), 15000);
    return () => {
      es.close();
      clearInterval(id);
    };
  }, []);

  const sorted = useMemo(
    () =>
      [...rows].sort(
        (a, b) => new Date(b.openedAt).getTime() - new Date(a.openedAt).getTime(),
      ),
    [rows],
  );

  return (
    <TooltipProvider delay={350}>
    <section className="flex h-full min-h-0 flex-col border border-border bg-card/40">
      <header className="flex h-10 items-center justify-between border-b border-border px-3">
        <div className="flex items-center gap-2">
          <span className="type-caption text-muted-foreground">Live incidents</span>
          <span className="inline-flex h-5 items-center border border-border bg-background px-1.5 text-[10.5px] tabular-nums text-foreground">
            {sorted.length}
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Radio
            className={connected ? "h-3 w-3 text-primary" : "h-3 w-3 text-muted-foreground/60"}
            strokeWidth={2}
          />
          <span>{connected ? "live" : "offline"}</span>
        </div>
      </header>

      {/* Column headers */}
      <div className="grid grid-cols-[56px_1fr_170px_110px_70px_70px] items-center gap-3 border-b border-border/60 px-3 py-1.5 text-[10.5px] uppercase tracking-wider text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          Sev
          <HelperIcon label="Severity">
            How dangerous Shield judges this incident — <b>CRIT</b> / <b>HIGH</b> /{" "}
            <b>MED</b> / <b>LOW</b>. CRIT + EXPOSURE trigger auto-response under Contain+.
          </HelperIcon>
        </span>
        <span>Summary</span>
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
          <HelperIcon label="Report status" side="left">
            <b>pending</b> — AI analyst still generating the incident report.{" "}
            <b>ready</b> — classification, timeline and remediation are populated.
          </HelperIcon>
        </span>
      </div>

      <div className="flex-1 overflow-y-auto">
        {sorted.length === 0 ? (
          <EmptyState />
        ) : (
          <ul>
            <AnimatePresence initial={false}>
              {sorted.map((row) => (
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
                    className="grid grid-cols-[56px_1fr_170px_110px_70px_70px] items-center gap-3 border-b border-border/40 px-3 py-2 text-[12.5px] transition-colors hover:bg-primary/5"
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
                    <span className="truncate text-foreground">
                      {row.summary ??
                        <span className="text-muted-foreground">Report pending…</span>}
                    </span>
                    <span className="truncate font-mono text-[11.5px] text-muted-foreground">
                      {row.service}
                    </span>
                    <span className="truncate text-muted-foreground">{row.category}</span>
                    <span className="text-right font-mono tabular-nums text-muted-foreground">
                      {timeAgo(row.openedAt)}
                    </span>
                    <span className="text-right">
                      <StatusDot status={row.status} />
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

function StatusDot({ status }: { status: string }) {
  const s = status.toLowerCase();
  const color =
    s === "ready"
      ? "text-primary"
      : s === "pending" || s === "generating"
        ? "text-amber-400"
        : "text-muted-foreground";
  const label =
    s === "ready"
      ? "ready"
      : s === "generating"
        ? "gen…"
        : s === "pending"
          ? "pending"
          : s;
  return (
    <span className={cn("text-[10.5px] tabular-nums", color)}>{label}</span>
  );
}

function EmptyState() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 py-10 text-center">
      <div className="flex h-8 w-8 items-center justify-center border border-border bg-background text-primary">
        <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
      </div>
      <div className="text-[12.5px] text-foreground">All clear</div>
      <div className="max-w-xs text-[11.5px] text-muted-foreground">
        No incidents. Fire a category from the Simulate button to see detection light up.
      </div>
    </div>
  );
}
