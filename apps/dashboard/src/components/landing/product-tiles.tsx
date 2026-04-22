"use client";

import { motion } from "framer-motion";
import { Activity, ShieldCheck, Sparkles, type LucideIcon } from "lucide-react";

const TILES: Array<{
  id: string;
  icon: LucideIcon;
  title: string;
  tagline: string;
}> = [
  {
    id: "detect",
    icon: Activity,
    title: "Runtime Detection",
    tagline: "Pattern-matched log monitoring",
  },
  {
    id: "contain",
    icon: ShieldCheck,
    title: "Reversible Containment",
    tagline: "Scale-to-zero, rollback, restart",
  },
  {
    id: "report",
    icon: Sparkles,
    title: "AI Incident Reports",
    tagline: "Automated post-mortems with remediation",
  },
];

export function ProductTiles() {
  return (
    <section className="border-b border-t border-border">
      <motion.div
        className="mx-auto grid max-w-7xl grid-cols-1 md:grid-cols-12"
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.3 }}
        variants={{
          hidden: {},
          visible: { transition: { staggerChildren: 0.1 } },
        }}
      >
        {TILES.map((t, i) => (
          <motion.a
            key={t.id}
            href={`#${t.id}`}
            variants={{
              hidden: { opacity: 0, y: 16 },
              visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } },
            }}
            whileHover={{ y: -2 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className={`group relative flex flex-col items-center gap-3 p-10 text-center transition-colors hover:bg-muted/20 md:col-span-4 ${
              i < TILES.length - 1 ? "md:border-r md:border-border" : ""
            } ${i > 0 ? "border-t md:border-t-0 border-border" : ""}`}
          >
            <div className="flex h-10 w-10 items-center justify-center border border-border bg-background text-primary transition-all group-hover:border-primary/50 group-hover:shadow-[0_0_20px_rgba(215,255,75,0.25)]">
              <t.icon className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <h2 className="type-heading text-foreground">{t.title}</h2>
            <p className="type-body-sm text-muted-foreground">{t.tagline}</p>
          </motion.a>
        ))}
      </motion.div>
    </section>
  );
}
