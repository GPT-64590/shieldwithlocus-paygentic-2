"use client";

import { useSession } from "next-auth/react";
import { Sparkles } from "lucide-react";

/**
 * Shown to every authenticated user — ShieldWithLocus currently operates as a
 * single shared demo environment. Per-workspace data scoping ships
 * post-hackathon; until then, all logins see the same `shield-demo-vulnerable`
 * incidents + simulate actions. Banner sets that expectation up front.
 */
export function DemoModeBanner() {
  const { status } = useSession();
  if (status !== "authenticated") return null;

  return (
    <div className="flex h-7 items-center gap-1.5 border-b border-border bg-primary/8 px-4 text-[11px] text-muted-foreground">
      <Sparkles className="h-3 w-3 shrink-0 text-primary" strokeWidth={1.75} />
      <span className="font-medium text-foreground/80">Shared demo environment</span>
      <span className="text-border">·</span>
      <span>
        Live incidents, logs, and simulate actions all target a single shared{" "}
        <code className="font-mono text-foreground/80">shield-demo-vulnerable</code>{" "}
        service. Per-account workspace scoping ships post-hackathon.
      </span>
    </div>
  );
}
