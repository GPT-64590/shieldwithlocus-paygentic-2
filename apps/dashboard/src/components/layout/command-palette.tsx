"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  Activity,
  AlertTriangle,
  LayoutGrid,
  Settings,
  Zap,
  Filter,
  LogOut,
  Pin,
  PinOff,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { useSidebar } from "@/contexts/sidebar-context";
import { cn } from "@/lib/utils";
import { notifyAttackEnd, notifyAttackStart, useAttackStatus } from "@/lib/attack-events";

const ATTACK_MIN_MS: Record<string, number> = {
  scanner_probe: 3500,
  rce_probe: 2500,
  auth_brute_force: 5000,
  secret_exposure: 2500,
  malware_deploy: 4000,
  sqli_error: 2500,
};

type Action = {
  id: string;
  section: string;
  label: string;
  hint?: string;
  icon: LucideIcon;
  keywords?: string[];
  destructive?: boolean;
  disabled?: boolean;
  run: () => void | Promise<void>;
};

/**
 * Global ⌘K command palette. Mounts in MainShell, listens for meta-K / ctrl-K
 * anywhere, and provides keyboard-driven access to navigation, incident filters,
 * attack simulations, and account actions.
 */
export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlight, setHighlight] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const { pinned, togglePinned } = useSidebar();
  const attack = useAttackStatus();

  // Global hotkey + custom toggle event (from header button, etc.)
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && (e.key === "k" || e.key === "K")) {
        e.preventDefault();
        setOpen((o) => !o);
        return;
      }
      if (e.key === "Escape" && open) {
        setOpen(false);
      }
    }
    function onToggle() {
      setOpen((o) => !o);
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("shield:toggle-command-palette", onToggle as EventListener);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("shield:toggle-command-palette", onToggle as EventListener);
    };
  }, [open]);

  // Focus input on open
  useEffect(() => {
    if (open) {
      setQuery("");
      setHighlight(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  const close = useCallback(() => setOpen(false), []);

  const go = useCallback(
    (href: string) => {
      router.push(href);
      close();
    },
    [router, close],
  );

  async function fireAttack(category: string) {
    if (attack.busy) return; // guarded — shouldn't be clickable, but belt-and-braces
    close();
    const label = category.replace(/_/g, " ");
    const minMs = ATTACK_MIN_MS[category] ?? 3000;
    notifyAttackStart(label, minMs);
    try {
      const r = await fetch(
        `/api/agent/api/demo/attack?category=${encodeURIComponent(category)}`,
        { method: "POST" },
      );
      if (!r.ok) {
        toast.error(`Attack failed (${r.status})`);
        notifyAttackEnd();
        return;
      }
      toast.success(`${label} firing…`);
    } catch {
      toast.error("Agent unreachable");
      notifyAttackEnd();
    }
  }

  const simDisabled = attack.busy;
  const simHint = attack.firing
    ? `in progress: ${attack.label}`
    : attack.awaitingReport
      ? "AI analyst generating report"
      : attack.reason === "rateLimited"
        ? "Rate-limited (60/hr)"
        : undefined;

  const actions: Action[] = useMemo(
    () => [
      // Navigate
      { id: "nav.cc", section: "Navigate", label: "Command Center", icon: Activity, keywords: ["home", "dashboard", "overview"], run: () => go("/command-center") },
      { id: "nav.inc", section: "Navigate", label: "Incidents", icon: AlertTriangle, keywords: ["alerts", "list"], run: () => go("/incidents") },
      { id: "nav.svc", section: "Navigate", label: "Services", icon: LayoutGrid, keywords: ["monitored", "locus"], run: () => go("/services") },
      { id: "nav.set", section: "Navigate", label: "Settings", icon: Settings, keywords: ["config", "connect"], run: () => go("/settings") },

      // Filter
      { id: "filter.all", section: "Filter incidents", label: "All incidents", icon: Filter, run: () => go("/incidents") },
      { id: "filter.open", section: "Filter incidents", label: "Open incidents", icon: Filter, hint: "open + contained", run: () => go("/incidents?severity=open") },
      { id: "filter.crit", section: "Filter incidents", label: "Critical only", icon: Filter, hint: "CRIT + EXPOSURE", run: () => go("/incidents?severity=critical") },
      { id: "filter.high", section: "Filter incidents", label: "High only", icon: Filter, run: () => go("/incidents?severity=high") },
      { id: "filter.med", section: "Filter incidents", label: "Medium only", icon: Filter, run: () => go("/incidents?severity=medium") },
      { id: "filter.low", section: "Filter incidents", label: "Low only", icon: Filter, run: () => go("/incidents?severity=low") },

      // Simulate
      { id: "sim.recon", section: "Simulate attack", label: "Reconnaissance", icon: Zap, hint: simHint ?? "scanner probe", disabled: simDisabled, run: () => fireAttack("scanner_probe") },
      { id: "sim.rce", section: "Simulate attack", label: "Remote Code Execution", icon: Zap, hint: simHint ?? "Log4Shell / shell", disabled: simDisabled, keywords: ["jndi", "log4shell"], run: () => fireAttack("rce_probe") },
      { id: "sim.brute", section: "Simulate attack", label: "Credential brute force", icon: Zap, hint: simHint, disabled: simDisabled, run: () => fireAttack("auth_brute_force") },
      { id: "sim.secret", section: "Simulate attack", label: "Secret exposure", icon: Zap, hint: simHint, disabled: simDisabled, run: () => fireAttack("secret_exposure") },
      { id: "sim.malware", section: "Simulate attack", label: "Malware deploy", icon: Zap, hint: simHint, disabled: simDisabled, keywords: ["miner", "xmrig"], run: () => fireAttack("malware_deploy") },
      { id: "sim.sqli", section: "Simulate attack", label: "SQL injection", icon: Zap, hint: simHint, disabled: simDisabled, run: () => fireAttack("sqli_error") },

      // Account
      {
        id: "ui.pin",
        section: "Interface",
        label: pinned ? "Unpin sidebar" : "Pin sidebar open",
        icon: pinned ? PinOff : Pin,
        run: () => {
          togglePinned();
          close();
        },
      },
      {
        id: "acct.signout",
        section: "Account",
        label: "Sign out",
        icon: LogOut,
        destructive: true,
        run: async () => {
          close();
          try {
            await signOut({ redirect: false });
            toast.success("Signed out");
            router.push("/");
          } catch {
            toast.error("Sign out failed");
          }
        },
      },
    ],
    [go, pinned, togglePinned, close, router, simDisabled, simHint],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter((a) => {
      const hay = [a.label, a.section, a.hint ?? "", ...(a.keywords ?? [])]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [actions, query]);

  // Group by section, preserving original order
  const grouped = useMemo(() => {
    const g = new Map<string, Action[]>();
    for (const a of filtered) {
      const arr = g.get(a.section) ?? [];
      arr.push(a);
      g.set(a.section, arr);
    }
    return g;
  }, [filtered]);

  // Clamp highlight within filtered list
  useEffect(() => {
    if (highlight >= filtered.length) setHighlight(Math.max(0, filtered.length - 1));
  }, [filtered.length, highlight]);

  function onKeyInput(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlight((h) => Math.min(filtered.length - 1, h + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlight((h) => Math.max(0, h - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const a = filtered[highlight];
      if (a && !a.disabled) void a.run();
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="cp"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.12 }}
          className="fixed inset-0 z-[60] flex items-start justify-center bg-black/40 pt-[12vh] backdrop-blur-sm"
          onClick={close}
        >
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="Command palette"
            className="w-full max-w-xl border border-border bg-card/95 shadow-2xl"
          >
            <div className="flex h-11 items-center gap-2 border-b border-border px-3">
              <Search className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.75} />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setHighlight(0);
                }}
                onKeyDown={onKeyInput}
                placeholder="Type a command, navigate, or search…"
                className="w-full bg-transparent text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none"
                autoComplete="off"
                spellCheck={false}
              />
              <span className="border border-border px-1 text-[10px] tabular-nums text-muted-foreground">
                ESC
              </span>
            </div>

            <div className="max-h-[56vh] overflow-y-auto">
              {filtered.length === 0 ? (
                <div className="px-4 py-8 text-center text-[12.5px] text-muted-foreground">
                  No commands match &ldquo;{query}&rdquo;.
                </div>
              ) : (
                (() => {
                  let runningIndex = -1;
                  return Array.from(grouped.entries()).map(([section, items]) => (
                    <div key={section}>
                      <div className="border-b border-border/60 bg-background/30 px-3 py-1 type-caption text-muted-foreground">
                        {section}
                      </div>
                      <ul>
                        {items.map((a) => {
                          runningIndex++;
                          const active = runningIndex === highlight;
                          return (
                            <li key={a.id}>
                              <button
                                type="button"
                                disabled={a.disabled}
                                onMouseEnter={() => {
                                  if (!a.disabled) setHighlight(runningIndex);
                                }}
                                onClick={() => {
                                  if (!a.disabled) void a.run();
                                }}
                                className={cn(
                                  "flex w-full items-center gap-3 px-3 py-2 text-left text-[13px] transition-colors",
                                  a.disabled
                                    ? "cursor-not-allowed opacity-40"
                                    : active
                                      ? "bg-primary/10 text-foreground"
                                      : "text-muted-foreground hover:bg-primary/5",
                                )}
                              >
                                <a.icon
                                  className={cn(
                                    "h-3.5 w-3.5 shrink-0",
                                    a.destructive ? "text-destructive" : active ? "text-primary" : "text-muted-foreground/80",
                                  )}
                                  strokeWidth={1.75}
                                />
                                <span className="flex-1 truncate text-foreground">
                                  {a.label}
                                </span>
                                {a.hint && (
                                  <span className="truncate text-[11px] text-muted-foreground/80">
                                    {a.hint}
                                  </span>
                                )}
                                {active && (
                                  <span className="border border-border px-1 text-[10px] tabular-nums text-muted-foreground">
                                    ↵
                                  </span>
                                )}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ));
                })()
              )}
            </div>

            <footer className="flex items-center gap-3 border-t border-border px-3 py-1.5 text-[10.5px] text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Kbd>↑</Kbd><Kbd>↓</Kbd> navigate
              </span>
              <span className="inline-flex items-center gap-1">
                <Kbd>↵</Kbd> run
              </span>
              <span className="inline-flex items-center gap-1">
                <Kbd>esc</Kbd> close
              </span>
              <span className="ml-auto inline-flex items-center gap-1">
                <Kbd>⌘</Kbd><Kbd>K</Kbd> toggle
              </span>
            </footer>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex h-4 items-center border border-border bg-background px-1 font-mono text-[9.5px] tabular-nums text-muted-foreground">
      {children}
    </span>
  );
}
