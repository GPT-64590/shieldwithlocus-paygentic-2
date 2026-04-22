"use client";

import Link from "next/link";
import { motion, useMotionValueEvent, useScroll } from "framer-motion";
import { useState } from "react";
import { ShieldMark } from "@/components/ui/shield-wordmark";
import { LocusWordmark } from "@/components/ui/locus-wordmark";
import { buttonVariants } from "@/components/ui/button";

export function LandingNav() {
  const { scrollY } = useScroll();
  const [hidden, setHidden] = useState(false);

  useMotionValueEvent(scrollY, "change", (latest) => {
    const prev = scrollY.getPrevious() ?? 0;
    if (latest > prev && latest > 120) {
      // scrolling down past the initial zone → hide
      setHidden(true);
    } else {
      // scrolling up or near top → show
      setHidden(false);
    }
  });

  return (
    <motion.header
      initial={{ y: 0 }}
      animate={{ y: hidden ? "-100%" : "0%" }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="sticky top-0 z-40 border-b border-border bg-background"
    >
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-6">
        <Link href="/" className="flex items-center gap-2" aria-label="ShieldWithLocus">
          <ShieldMark size={20} className="text-primary" />
          <span className="type-wordmark text-foreground">ShieldWith</span>
          <LocusWordmark className="text-foreground" height={16} />
        </Link>
        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="type-body-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            Log in
          </Link>
          <Link href="/register" className={buttonVariants({ variant: "default", size: "sm" })}>
            Try the demo
          </Link>
        </div>
      </div>
    </motion.header>
  );
}
