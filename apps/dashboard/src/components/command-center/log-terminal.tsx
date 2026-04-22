"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Terminal as TerminalIcon,
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  Trash2,
  Radio,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { HelperIcon } from "@/components/ui/helper-icon";
import { TooltipProvider } from "@/components/ui/tooltip";
import { notifyLogActivity, useAttackStatus } from "@/lib/attack-events";

type LogEvent = {
  type: "log_line";
  ts: number;
  serviceId: string;
  serviceName: string;
  message: string;
  hits: Array<{ id: string; category: string }>;
};

type Line = {
  id: string;
  ts: number;
  service: string;
  message: string;
  hits: string[];
};

const MAX_LINES = 250;

const CAT_COLOR: Record<string, string> = {
  rce_probe: "text-destructive",
  secret_exposure: "text-destructive",
  malware_deploy: "text-destructive",
  sqli_error: "text-amber-400",
  auth_brute_force: "text-amber-400",
  scanner_probe: "text-yellow-300",
};

function fmtTime(ts: number) {
  const d = new Date(ts);
  return (
    String(d.getHours()).padStart(2, "0") +
    ":" +
    String(d.getMinutes()).padStart(2, "0") +
    ":" +
    String(d.getSeconds()).padStart(2, "0") +
    "." +
    String(d.getMilliseconds()).padStart(3, "0")
  );
}

export function LogTerminal({
  defaultHeight = 220,
}: {
  defaultHeight?: number;
}) {
  const [lines, setLines] = useState<Line[]>([]);
  const [connected, setConnected] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [paused, setPaused] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const bufferRef = useRef<Line[]>([]);
  const attack = useAttackStatus();

  // Fetch recent log history on mount so a reloaded tab doesn't start empty.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/agent/api/logs/recent?limit=200", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { logs: [] }))
      .then((data: { logs: LogEvent[] }) => {
        if (cancelled) return;
        const hydrated: Line[] = (data.logs ?? []).map((logEv) => ({
          id: `${logEv.ts}-${Math.random().toString(36).slice(2, 7)}`,
          ts: logEv.ts,
          service: logEv.serviceName ?? "—",
          message: logEv.message,
          hits: (logEv.hits ?? []).map((h) => h.category),
        }));
        setLines(hydrated);
      })
      .catch(() => {
        // silent — empty is fine
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const es = new EventSource("/api/agent/api/stream");
    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);
    es.onmessage = (e) => {
      try {
        const ev = JSON.parse(e.data) as { type?: string } & Record<string, unknown>;
        if (ev?.type !== "log_line") return;
        const logEv = ev as unknown as LogEvent;
        const line: Line = {
          id: `${logEv.ts}-${Math.random().toString(36).slice(2, 7)}`,
          ts: logEv.ts,
          service: logEv.serviceName ?? "—",
          message: logEv.message,
          hits: (logEv.hits ?? []).map((h) => h.category),
        };

        // Accumulate into a ref; flush to state on a 100ms tick to avoid storm re-renders
        bufferRef.current.push(line);
        if (bufferRef.current.length > MAX_LINES) {
          bufferRef.current = bufferRef.current.slice(-MAX_LINES);
        }
        // Let the global attack-status state machine know we're still receiving lines
        notifyLogActivity();
      } catch {}
    };
    return () => es.close();
  }, []);

  // Tick — flush buffered lines to state ~10fps when not paused
  useEffect(() => {
    const id = setInterval(() => {
      if (paused) return;
      if (bufferRef.current.length === 0) return;
      setLines((prev) => {
        const merged = [...prev, ...bufferRef.current];
        bufferRef.current = [];
        return merged.length > MAX_LINES ? merged.slice(-MAX_LINES) : merged;
      });
    }, 100);
    return () => clearInterval(id);
  }, [paused]);

  // Auto-scroll to bottom unless user is hovering (paused by hover)
  useEffect(() => {
    if (paused) return;
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [lines, paused]);

  const count = useMemo(() => lines.length, [lines]);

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
        <TerminalIcon className="h-3.5 w-3.5 text-primary" strokeWidth={1.75} />
        <span className="inline-flex items-center gap-1 type-caption text-muted-foreground">
          Container logs
          <HelperIcon label="Container logs">
            Real log lines streamed from the monitored service&rsquo;s container via Locus SSE.
            Lines with IOC matches are highlighted —{" "}
            <span className="text-destructive">red</span> = critical (RCE, secret, malware),{" "}
            <span className="text-amber-400">amber</span> = probable (SQLi, brute force),{" "}
            <span className="text-yellow-300">yellow</span> = reconnaissance. Hover over the panel
            to pause auto-scroll.
          </HelperIcon>
        </span>
        <span className="inline-flex h-5 items-center border border-border bg-card px-1.5 text-[10.5px] tabular-nums text-foreground">
          {count}
        </span>
        <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
          <Radio
            className={connected ? "h-3 w-3 text-primary" : "h-3 w-3 text-muted-foreground/60"}
            strokeWidth={2}
          />
          <span>{connected ? "live" : "offline"}</span>
        </div>

        {attack.firing && (
          <div className="ml-3 inline-flex items-center gap-1.5 border border-primary/40 bg-primary/10 px-2 py-0.5 text-[11px] text-primary">
            <motion.span
              className="h-1.5 w-1.5 rounded-full bg-primary"
              animate={{ opacity: [1, 0.3, 1] }}
              transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
            />
            <Zap className="h-3 w-3" strokeWidth={2.25} />
            <span className="font-medium">Firing: {attack.label}…</span>
          </div>
        )}

        <div className="flex-1" />

        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? "Resume stream" : "Pause stream"}
          title={paused ? "Resume" : "Pause"}
          className="inline-flex h-6 w-6 items-center justify-center text-muted-foreground hover:text-foreground"
        >
          {paused ? (
            <Play className="h-3.5 w-3.5" strokeWidth={1.75} />
          ) : (
            <Pause className="h-3.5 w-3.5" strokeWidth={1.75} />
          )}
        </button>
        <button
          type="button"
          onClick={() => {
            bufferRef.current = [];
            setLines([]);
          }}
          aria-label="Clear buffer"
          title="Clear"
          className="inline-flex h-6 w-6 items-center justify-center text-muted-foreground hover:text-foreground"
        >
          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
        </button>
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
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          className="flex-1 overflow-y-auto overflow-x-hidden px-2.5 py-1.5 font-mono text-[11.5px] leading-[1.55] text-[#c8c8c8]"
        >
          {lines.length === 0 ? (
            <EmptyTerminal attackLabel={attack.firing ? attack.label : null} />
          ) : (
            <ul>
              {lines.map((l) => (
                <LogRow key={l.id} line={l} />
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
    </TooltipProvider>
  );
}

function LogRow({ line }: { line: Line }) {
  const hit = line.hits[0];
  const lineColor = hit ? (CAT_COLOR[hit] ?? "text-primary") : "";
  const hasHit = line.hits.length > 0;

  return (
    <li className={cn("flex items-baseline gap-2", hasHit && "bg-destructive/3")}>
      <span className="shrink-0 select-none text-[10.5px] tabular-nums text-muted-foreground/70">
        {fmtTime(line.ts)}
      </span>
      <span className="shrink-0 select-none text-[10.5px] text-muted-foreground/60">
        {line.service}
      </span>
      {hasHit && (
        <span
          className={cn(
            "shrink-0 select-none border px-1 text-[9.5px] uppercase tracking-wider",
            lineColor,
            "border-current/40",
          )}
          title={line.hits.join(", ")}
        >
          {hit?.replace(/_/g, " ")}
        </span>
      )}
      <span className={cn("min-w-0 truncate", lineColor || "text-[#dcdcdc]")}>
        {line.message}
      </span>
    </li>
  );
}

function EmptyTerminal({ attackLabel }: { attackLabel: string | null }) {
  if (attackLabel) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 py-6 text-center">
        <motion.div
          className="flex items-center gap-2 font-mono text-[11.5px] text-primary"
          animate={{ opacity: [0.45, 1, 0.45] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
        >
          <Dots />
          <span>priming attacker — waiting for first log line</span>
          <Dots />
        </motion.div>
        <div className="text-[10.5px] text-muted-foreground">
          Firing: {attackLabel}
        </div>
      </div>
    );
  }
  return (
    <div className="flex h-full flex-col items-center justify-center gap-1 py-6 text-center">
      <div className="text-[11px] text-muted-foreground">
        Waiting for log lines…
      </div>
      <div className="text-[10.5px] text-muted-foreground/60">
        Fire an attack from the Simulate button to see real container output stream in.
      </div>
    </div>
  );
}

function Dots() {
  return (
    <motion.span
      className="inline-block font-mono"
      animate={{ opacity: [0.3, 1, 0.3] }}
      transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
    >
      {"•••"}
    </motion.span>
  );
}
