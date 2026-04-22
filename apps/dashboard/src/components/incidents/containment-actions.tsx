"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ShieldAlert,
  ChevronDown,
  ArrowDownToDot,
  RotateCcw,
  RefreshCw,
  AlertTriangle,
  Loader2,
  CheckCircle2,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

type Kind = "contain" | "scale_to_zero" | "rollback" | "restart";

type ActionSpec = {
  kind: Kind;
  label: string;
  icon: LucideIcon;
  description: string;
  impact: string;
  reversible: string;
  /** True when the action is disabled for the shared-demo deployment because
   * triggering it would break the demo for every subsequent visitor. */
  demoLocked?: true;
  demoLockedReason?: string;
};

const ACTIONS: Record<Kind, ActionSpec> = {
  contain: {
    kind: "contain",
    label: "Contain now",
    icon: ShieldAlert,
    description:
      "Scale the service to zero and roll back to the last healthy deployment in one sequence. The recommended containment move for a confirmed attack.",
    impact:
      "Traffic to this service halts immediately. If a healthy rollback target exists, a new deployment of the previous healthy image starts next.",
    reversible: "Fully reversible — restore scale and redeploy any time.",
    demoLocked: true,
    demoLockedReason:
      "Disabled on the shared demo — this would scale shield-demo-vulnerable to 0 then redeploy the previous image, interrupting the monitored service for ~30–60s for every visitor. The implementation is real; audit it in the GitHub source under apps/agent/src/response/.",
  },
  scale_to_zero: {
    kind: "scale_to_zero",
    label: "Scale to zero",
    icon: ArrowDownToDot,
    description:
      "Park the service without rolling back. Useful when you want the attacker to lose access right now but the deploy history has no clean target.",
    impact: "Traffic halts. No rollback is attempted.",
    reversible: "Fully reversible — restore scale from the Locus dashboard or redeploy.",
    demoLocked: true,
    demoLockedReason:
      "Disabled on the shared demo — scaling shield-demo-vulnerable to 0 takes the monitored service offline for every visitor and the dashboard can't bring it back. The implementation is real; audit it in the GitHub source under packages/locus-client/src/endpoints.ts.",
  },
  rollback: {
    kind: "rollback",
    label: "Rollback only",
    icon: RotateCcw,
    description:
      "Roll back to the last healthy deployment without scaling to zero first. Use when you've already isolated the service elsewhere.",
    impact: "A new deployment of the previous healthy image replaces the current one.",
    reversible: "Reversible by deploying forward again.",
    demoLocked: true,
    demoLockedReason:
      "Disabled on the shared demo — rolling back shield-demo-vulnerable would deploy an older image and interrupt the monitored service for every visitor during the ~30–60s redeploy. The implementation is real; audit it in the GitHub source under apps/agent/src/response/contain.ts.",
  },
  restart: {
    kind: "restart",
    label: "Restart service",
    icon: RefreshCw,
    description:
      "Bounce the running containers without changing the deployment. Clears in-memory state; useful for low-severity incidents.",
    impact: "Brief downtime while the service rolls. No code change.",
    reversible: "Not applicable — restart is not a state change.",
    demoLocked: true,
    demoLockedReason:
      "Disabled on the shared demo — a restart bounces shield-demo-vulnerable for every visitor and drops the live log stream for ~20s. The implementation is real; audit it in the GitHub source under apps/agent/src/routes/actions.ts.",
  },
};

const TERMINAL_STATUSES = new Set(["resolved", "dismissed", "recovered"]);

export function ContainmentActions({
  incidentId,
  status,
}: {
  incidentId: string;
  status: string;
}) {
  const router = useRouter();
  const [firing, setFiring] = useState<Kind | null>(null);
  const [confirming, setConfirming] = useState<Kind | null>(null);

  const lowered = (status ?? "open").toLowerCase();
  const alreadyContained = lowered === "contained";
  const terminal = TERMINAL_STATUSES.has(lowered);
  const disabled = !!firing || terminal;
  const containDemoLocked = !!ACTIONS.contain.demoLocked;
  const primaryDisabled = disabled || containDemoLocked;

  async function runKind(kind: Kind) {
    setConfirming(null);
    setFiring(kind);
    const spec = ACTIONS[kind];
    const toastId = toast.loading(`${spec.label}…`);
    try {
      const r = await fetch(`/api/agent/api/incidents/${incidentId}/actions/${kind}`, {
        method: "POST",
      });
      const body = (await r.json().catch(() => ({}))) as {
        ok?: boolean;
        outcome?: string;
        error?: string;
        rollbackDeploymentId?: string;
      };
      if (!r.ok || body.ok === false) {
        const msg =
          body.error ||
          (body.outcome === "no_rollback_target"
            ? "No healthy rollback target available"
            : `${spec.label} failed (${r.status})`);
        toast.error(msg, { id: toastId });
      } else {
        const detail =
          body.outcome === "paused_no_target"
            ? "scaled to zero; no rollback target"
            : body.outcome === "rolled_back"
              ? `rolled back → ${body.rollbackDeploymentId?.slice(0, 12)}…`
              : "done";
        toast.success(`${spec.label}: ${detail}`, { id: toastId });
        router.refresh();
      }
    } catch {
      toast.error("Agent unreachable", { id: toastId });
    }
    setFiring(null);
  }

  const primary = ACTIONS.contain;

  return (
    <TooltipProvider delay={350}>
      <div className="flex items-center gap-2">
        {alreadyContained ? (
          <span className="inline-flex h-8 items-center gap-1.5 border border-emerald-500/40 bg-emerald-500/10 px-3 text-[12.5px] text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} />
            Contained
          </span>
        ) : null}

        <div className="inline-flex items-stretch">
          <Tooltip>
            <TooltipTrigger
              render={
                <button
                  type="button"
                  onClick={() => !containDemoLocked && setConfirming("contain")}
                  disabled={primaryDisabled}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 border px-3 text-[12.5px] font-medium transition-colors",
                    containDemoLocked
                      ? "cursor-not-allowed border-border bg-background text-muted-foreground opacity-60"
                      : terminal
                        ? "cursor-not-allowed border-border bg-background text-muted-foreground opacity-60"
                        : alreadyContained
                          ? "border-border bg-background text-foreground hover:border-destructive hover:text-destructive"
                          : "border-destructive bg-destructive/15 text-destructive hover:bg-destructive/25",
                    primaryDisabled && !containDemoLocked && "cursor-not-allowed opacity-70",
                  )}
                >
                  {firing === "contain" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={2} />
                  ) : (
                    <ShieldAlert className="h-3.5 w-3.5" strokeWidth={2} />
                  )}
                  {alreadyContained ? "Contain again" : "Contain now"}
                  {containDemoLocked && (
                    <span className="ml-1 text-[10px] uppercase tracking-wider text-muted-foreground/70">
                      demo locked
                    </span>
                  )}
                </button>
              }
            />
            <TooltipContent side="bottom" className="max-w-xs">
              <div className="space-y-1">
                <div className="font-medium">{primary.label}</div>
                <div className="opacity-90">
                  {containDemoLocked ? primary.demoLockedReason : primary.description}
                </div>
              </div>
            </TooltipContent>
          </Tooltip>

          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <button
                  type="button"
                  disabled={disabled}
                  aria-label="More containment actions"
                  className={cn(
                    "inline-flex h-8 items-center border border-l-0 px-1.5 text-[12.5px] transition-colors",
                    containDemoLocked
                      ? "cursor-not-allowed border-border bg-background text-muted-foreground opacity-60"
                      : terminal
                        ? "cursor-not-allowed border-border bg-background text-muted-foreground opacity-60"
                        : "border-destructive bg-destructive/15 text-destructive hover:bg-destructive/25",
                    disabled && !containDemoLocked && "cursor-not-allowed opacity-70",
                  )}
                >
                  <ChevronDown className="h-3.5 w-3.5" strokeWidth={2} />
                </button>
              }
            />
            <DropdownMenuContent align="end" sideOffset={6} className="w-64 p-1">
              <div className="px-2 py-1.5 type-caption text-muted-foreground">
                Granular actions
              </div>
              {(["scale_to_zero", "rollback", "restart"] as Kind[]).map((kind) => {
                const spec = ACTIONS[kind];
                const Icon = spec.icon;
                const itemDisabled = disabled || !!spec.demoLocked;
                return (
                  <Tooltip key={kind}>
                    <TooltipTrigger
                      render={
                        <DropdownMenuItem
                          disabled={itemDisabled}
                          onClick={() => setConfirming(kind)}
                          className={cn(
                            "flex items-start gap-2.5 px-2 py-1.5",
                            spec.demoLocked && "cursor-not-allowed opacity-50",
                          )}
                        >
                          <Icon
                            className={cn(
                              "mt-0.5 h-3.5 w-3.5 shrink-0",
                              spec.demoLocked ? "text-muted-foreground" : "text-destructive",
                            )}
                            strokeWidth={1.75}
                          />
                          <div className="flex-1 min-w-0">
                            <div
                              className={cn(
                                "text-[13px]",
                                spec.demoLocked ? "text-muted-foreground" : "text-foreground",
                              )}
                            >
                              {spec.label}
                              {spec.demoLocked && (
                                <span className="ml-1.5 text-[10px] uppercase tracking-wider text-muted-foreground/70">
                                  demo locked
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-muted-foreground truncate">
                              {spec.impact.split(".")[0]}
                            </div>
                          </div>
                        </DropdownMenuItem>
                      }
                    />
                    <TooltipContent side="left" className="max-w-xs">
                      <div className="space-y-1">
                        <div className="font-medium">{spec.label}</div>
                        <div className="opacity-90">
                          {spec.demoLocked ? spec.demoLockedReason : spec.description}
                        </div>
                      </div>
                    </TooltipContent>
                  </Tooltip>
                );
              })}
              <DropdownMenuSeparator />
              <div className="px-2 py-1.5 text-[11px] text-muted-foreground">
                All actions are reversible.
              </div>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <Dialog open={confirming !== null} onOpenChange={(o) => !o && setConfirming(null)}>
        <DialogContent className="max-w-md">
          {confirming && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-destructive" strokeWidth={2} />
                  {ACTIONS[confirming].label}?
                </DialogTitle>
                <DialogDescription className="pt-2">
                  {ACTIONS[confirming].description}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-2 border border-border bg-card/50 p-3 text-[12.5px]">
                <div>
                  <div className="type-caption text-muted-foreground">Impact</div>
                  <div className="mt-0.5 text-foreground">{ACTIONS[confirming].impact}</div>
                </div>
                <div>
                  <div className="type-caption text-muted-foreground">Reversibility</div>
                  <div className="mt-0.5 text-muted-foreground">
                    {ACTIONS[confirming].reversible}
                  </div>
                </div>
              </div>

              <DialogFooter>
                <button
                  type="button"
                  onClick={() => setConfirming(null)}
                  className="inline-flex h-9 items-center border border-border bg-background px-3 text-[13px] text-foreground hover:border-muted-foreground"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => runKind(confirming)}
                  className="inline-flex h-9 items-center gap-2 border border-destructive bg-destructive/20 px-3 text-[13px] font-medium text-destructive hover:bg-destructive/30"
                >
                  <ShieldAlert className="h-3.5 w-3.5" strokeWidth={2} />
                  Confirm {ACTIONS[confirming].label.toLowerCase()}
                </button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </TooltipProvider>
  );
}
