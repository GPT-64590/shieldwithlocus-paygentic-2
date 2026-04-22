"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { SimulateButton } from "./simulate-button";

export function CommandHeader({
  project = "shieldwithlocus",
  env = "production",
  agentHealthy,
}: {
  project?: string;
  env?: string;
  agentHealthy: boolean | null;
}) {
  const [now, setNow] = useState<string>("");

  useEffect(() => {
    const fmt = () =>
      new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      });
    setNow(fmt());
    const id = setInterval(() => setNow(fmt()), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <header className="flex h-11 items-center gap-3 border border-border bg-card/40 px-3">
      {/* Crumbs */}
      <div className="flex items-center gap-1.5 text-[12.5px]">
        <span className="text-muted-foreground">Command Center</span>
        <span className="text-border">/</span>
        <span className="text-foreground">{project}</span>
        <span
          className="ml-1 inline-flex h-5 items-center border border-border px-1.5 text-[10.5px] uppercase tracking-wider text-muted-foreground"
          title="Environment"
        >
          {env}
        </span>
      </div>

      {/* Agent health dot */}
      <div className="flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
        <span
          className={[
            "h-1.5 w-1.5 rounded-full",
            agentHealthy === null
              ? "bg-muted-foreground/60"
              : agentHealthy
                ? "bg-emerald-500"
                : "bg-destructive",
          ].join(" ")}
        />
        <span>
          agent{" "}
          {agentHealthy === null
            ? "…"
            : agentHealthy
              ? "online"
              : "offline"}
        </span>
      </div>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Command palette trigger */}
      <button
        type="button"
        onClick={() =>
          window.dispatchEvent(new CustomEvent("shield:toggle-command-palette"))
        }
        aria-label="Open command palette"
        title="Open command palette"
        className="hidden h-8 items-center gap-2 border border-border bg-background px-2.5 text-[12px] text-muted-foreground transition-colors hover:text-foreground sm:inline-flex"
      >
        <Search className="h-3.5 w-3.5" strokeWidth={1.75} />
        <span>Search</span>
        <span className="ml-2 border border-border px-1 text-[10px] tabular-nums">⌘K</span>
      </button>

      {/* Clock */}
      <span className="hidden font-mono text-[12px] tabular-nums text-muted-foreground md:inline">
        {now || "--:--:--"}
      </span>

      <SimulateButton />
    </header>
  );
}
