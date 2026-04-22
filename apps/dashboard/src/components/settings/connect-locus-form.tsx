"use client";

import { CheckCircle2, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// Obviously-masked placeholder shown to every user. No real key is ever
// accepted by the server — per-account workspace scoping is a post-hackathon
// feature, so the UI is read-only by design.
const MASKED_KEY = "claw_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx";

export function ConnectLocusForm() {
  return (
    <div className="space-y-5 max-w-lg">
      <div className="space-y-2">
        <Label htmlFor="apiKey">Locus API key</Label>
        <div className="relative">
          <Input
            id="apiKey"
            type="text"
            value={MASKED_KEY}
            readOnly
            disabled
            className="cursor-not-allowed pr-10 font-mono text-muted-foreground"
          />
          <Lock
            className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
            strokeWidth={1.75}
          />
        </div>
        <p className="type-body-sm text-muted-foreground">
          Read-only for every account during the shared demo. A fake key is
          shown above so the form reads naturally.
        </p>
      </div>

      <div className="flex items-start gap-2.5 border border-emerald-500/30 bg-emerald-500/5 p-3 text-[12.5px] text-foreground">
        <CheckCircle2
          className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
          strokeWidth={2}
        />
        <div className="space-y-1">
          <div className="font-medium">Demo workspace already connected</div>
          <div className="text-muted-foreground">
            Shield is subscribed to{" "}
            <code className="type-mono text-foreground">shield-demo-vulnerable</code>{" "}
            on the operator&rsquo;s Locus workspace via a server-side seed.
            Fire an attack from the Command Center to watch it in real time.
          </div>
        </div>
      </div>

      <Button
        type="button"
        disabled
        variant="outline"
        className="w-full sm:w-auto cursor-not-allowed opacity-60"
      >
        Connect (read-only demo)
      </Button>

      <p className="type-body-sm text-muted-foreground">
        Want per-account workspaces for real? That&rsquo;s on the post-hackathon
        roadmap &mdash; once services + incidents are scoped to the logged-in
        workspace, this form will unlock.
      </p>
    </div>
  );
}
