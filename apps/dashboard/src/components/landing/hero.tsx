import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { CornerCross } from "./corner-cross";
import { HeroVisual } from "./hero-visual";
import { BulletinPill } from "./bulletin-pill";
import { GridOverlay } from "./grid-overlay";

export function Hero() {
  return (
    <section className="relative pb-16 lg:pb-20">
      <GridOverlay />
      <BulletinPill />

      <div className="relative mx-auto max-w-7xl px-6 pt-10 lg:pt-14">
        <div className="relative grid grid-cols-1 border border-border bg-background lg:grid-cols-[1.1fr_1fr]">
          <CornerCross position="top-left" />
          <CornerCross position="top-right" />
          <CornerCross position="bottom-left" />
          <CornerCross position="bottom-right" />

          <div className="relative border-b border-border lg:border-b-0 lg:border-r">
            <HeroVisual />
          </div>

          <div className="flex flex-col justify-center gap-6 px-8 py-16 lg:px-12">
            <h1 className="type-display-xl leading-[1.05] text-foreground">
              Secure everything, <br />
              compromise <span className="font-editorial italic">nothing</span>.
            </h1>
            <p className="type-body-lg max-w-xl text-muted-foreground">
              Runtime security for every service on BuildWithLocus &mdash; protecting you from
              attacks that exploit the gaps in your own code. Detect them live in the log stream,
              open AI-authored incident reports, and contain the blast radius automatically,
              through the deploy API you already use to ship.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link href="/login" className={buttonVariants({ variant: "default", size: "lg" })}>
                Try the live demo
              </Link>
              <Link href="#detect" className={buttonVariants({ variant: "outline", size: "lg" })}>
                How it works
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
