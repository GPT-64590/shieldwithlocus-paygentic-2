import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function BulletinPill() {
  return (
    <div className="flex justify-center pt-8">
      <Link
        href="/login"
        className="group inline-flex items-center gap-3 border border-border bg-card/80 px-4 py-1.5 type-caption text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
      >
        <span className="text-foreground">Now live</span>
        <span>&middot;</span>
        <span>Runtime security monitoring on BuildWithLocus beta.</span>
        <span className="inline-flex items-center gap-1 text-primary">
          Try the demo
          <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" strokeWidth={1.75} />
        </span>
      </Link>
    </div>
  );
}
