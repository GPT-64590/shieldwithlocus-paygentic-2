import Link from "next/link";
import { ShieldMark } from "@/components/ui/shield-wordmark";
import { LocusWordmark } from "@/components/ui/locus-wordmark";
import { CornerCross } from "@/components/landing/corner-cross";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative min-h-dvh bg-background">
      <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
        {/* Left — branded panel (desktop only) */}
        <aside className="relative hidden overflow-hidden border-r border-border lg:flex lg:flex-col">
          {/* Subtle grid backdrop */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-[0.06]"
            style={{
              backgroundImage:
                "linear-gradient(var(--color-border-strong) 1px, transparent 1px), linear-gradient(90deg, var(--color-border-strong) 1px, transparent 1px)",
              backgroundSize: "48px 48px",
            }}
          />
          {/* Drifting lime scanline */}
          <span
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-primary/40 motion-safe:animate-[auth-scanline_9s_linear_infinite]"
          />
          {/* Soft lime wash anchored bottom-left */}
          <span
            aria-hidden
            className="pointer-events-none absolute -bottom-24 -left-24 h-[420px] w-[420px] rounded-full bg-primary/8 blur-3xl"
          />

          <CornerCross position="top-left" size={18} />
          <CornerCross position="top-right" size={18} />
          <CornerCross position="bottom-left" size={18} />
          <CornerCross position="bottom-right" size={18} />

          {/* Logo block top-left */}
          <div className="relative z-10 flex items-center gap-2 px-10 pt-10">
            <ShieldMark size={22} className="text-primary" />
            <span className="type-wordmark text-[15px] text-foreground">ShieldWith</span>
            <LocusWordmark className="text-foreground" height={15} />
          </div>

          {/* Editorial tagline */}
          <div className="relative z-10 flex flex-1 flex-col justify-center px-10 pb-10">
            <span className="type-caption text-muted-foreground">
              Runtime security for BuildWithLocus
            </span>
            <h2 className="mt-4 text-[42px] leading-[1.05] tracking-[-0.01em] text-foreground">
              Secure everything,
              <br />
              compromise{" "}
              <span className="font-editorial italic text-primary">nothing</span>.
            </h2>
            <p className="mt-6 max-w-md text-[13.5px] leading-relaxed text-muted-foreground">
              Live log detection, AI-authored incident reports, reversible containment &mdash;
              through the deploy API you already use to ship.
            </p>

            {/* Small stat row — subtle, not a sales pitch */}
            <div className="mt-10 grid max-w-sm grid-cols-3 gap-6 border-t border-border/60 pt-6">
              <Stat label="IOC categories" value="6" />
              <Stat label="Median MTTD" value="<5s" />
              <Stat label="Actions" value="reversible" />
            </div>
          </div>

          {/* Footer meta */}
          <div className="relative z-10 flex items-center justify-between px-10 pb-8 type-caption text-muted-foreground">
            <span>&copy; {new Date().getFullYear()} ShieldWithLocus</span>
            <Link
              href="/"
              className="transition-colors hover:text-foreground"
            >
              &larr; back to home
            </Link>
          </div>
        </aside>

        {/* Right — form panel */}
        <section className="relative flex flex-col justify-center px-6 py-10 sm:px-10 lg:px-16">
          {/* Mobile-only brand header */}
          <div className="mb-8 flex items-center gap-2 lg:hidden">
            <ShieldMark size={20} className="text-primary" />
            <span className="type-wordmark text-foreground">ShieldWith</span>
            <LocusWordmark className="text-foreground" height={14} />
          </div>

          <div className="relative mx-auto w-full max-w-sm">
            {/* Corner marks on the form card */}
            <CornerCross position="top-left" size={12} className="-left-3 -top-3" />
            <CornerCross position="top-right" size={12} className="-right-3 -top-3" />
            <CornerCross position="bottom-left" size={12} className="-left-3 -bottom-3" />
            <CornerCross position="bottom-right" size={12} className="-right-3 -bottom-3" />

            <div className="border border-border bg-card/30 px-6 py-8 sm:px-8 sm:py-10">
              {children}
            </div>

            {/* Fine-print under the card */}
            <p className="mt-6 text-center text-[11.5px] text-muted-foreground">
              By continuing you agree that this demo stack fires real HTTP probes
              against the deployed honeypot service and may change its autonomy
              level when an incident opens.
            </p>
          </div>

          {/* Mobile footer */}
          <div className="mt-10 flex items-center justify-between type-caption text-muted-foreground lg:hidden">
            <span>&copy; {new Date().getFullYear()} ShieldWithLocus</span>
            <Link href="/" className="transition-colors hover:text-foreground">
              &larr; home
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="type-caption text-muted-foreground">{label}</div>
      <div className="mt-0.5 text-[18px] font-light tabular-nums text-foreground">
        {value}
      </div>
    </div>
  );
}
