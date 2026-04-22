import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { CornerCross } from "./corner-cross";
import { Reveal } from "./reveal";

export function FinalCTA() {
  return (
    <section className="border-b border-border">
      <div className="mx-auto max-w-7xl px-6 py-24">
        <Reveal>
          <div className="relative border border-border bg-background">
            {/* + corner marks */}
            <CornerCross position="top-left" />
            <CornerCross position="top-right" />
            <CornerCross position="bottom-left" />
            <CornerCross position="bottom-right" />

            <div className="grid grid-cols-1 lg:grid-cols-[1.4fr_1fr]">
              {/* Primary CTA */}
              <div className="space-y-8 p-10 lg:p-14">
                <div className="space-y-3">
                  <h2 className="type-display-lg text-foreground">
                    <span className="text-foreground">Ready to watch?</span>{" "}
                    <span className="text-muted-foreground">
                      Sign in to the live demo or start monitoring your own services.
                    </span>
                  </h2>
                  <p className="max-w-xl type-body-lg text-muted-foreground">
                    Bring your{" "}
                    <span className="italic text-[#d7ff4b]">claw_</span> key and Shield picks up
                    every service in your workspace in under sixty seconds. No agent install, no
                    sidecar, no kernel module.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    href="/login"
                    className={buttonVariants({ variant: "default", size: "lg" })}
                  >
                    Try the demo
                  </Link>
                  <Link
                    href="/register"
                    className={buttonVariants({ variant: "outline", size: "lg" })}
                  >
                    Connect your workspace
                  </Link>
                </div>
              </div>

              {/* Secondary callout */}
              <div className="space-y-6 border-t border-border p-10 lg:border-l lg:border-t-0 lg:p-12">
                <div className="space-y-3">
                  <div className="type-caption text-muted-foreground">BuildWithLocus</div>
                  <p className="type-body-lg text-foreground">
                    <span className="font-medium">Built on Locus primitives.</span>{" "}
                    <span className="text-muted-foreground">
                      Shield uses SSE log streams, instant rollback, and scale-to-zero &mdash; the
                      same deploy API you can wire up in minutes.
                    </span>
                  </p>
                </div>
                <a
                  href="https://beta.buildwithlocus.com"
                  target="_blank"
                  rel="noreferrer"
                  className={buttonVariants({ variant: "outline", size: "default" })}
                >
                  Explore BuildWithLocus &rarr;
                </a>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
