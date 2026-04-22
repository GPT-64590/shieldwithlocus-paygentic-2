'use client';
import { motion } from 'framer-motion';

interface TimelineItem {
  ts: string;
  event: string;
}

export function IncidentTimeline({ items }: { items: TimelineItem[] }) {
  return (
    <ol className="relative border-l border-border pl-5 space-y-3">
      {items.map((it, i) => (
        <motion.li
          key={i}
          initial={{ opacity: 0, x: -5 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: i * 0.05, ease: [0.22, 1, 0.36, 1], duration: 0.3 }}
          className="relative"
        >
          <span className="absolute -left-[21px] h-2.5 w-2.5 rounded-full bg-primary" />
          <div className="type-mono text-xs text-muted-foreground">{it.ts}</div>
          <div className="type-body-sm">{it.event}</div>
        </motion.li>
      ))}
    </ol>
  );
}
