"use client";

import { animate, useInView, useMotionValue, useTransform } from "framer-motion";
import { useEffect, useRef, useState } from "react";

/**
 * Counts from 0 up to `value` when scrolled into view. Supports prefix
 * (e.g. "<") and suffix (e.g. "s" or " LLM"). For non-numeric values,
 * pass the raw value via `staticValue` to skip the animation.
 */
export function AnimatedCounter({
  value,
  suffix = "",
  prefix = "",
  staticValue,
  duration = 1.4,
}: {
  value: number;
  suffix?: string;
  prefix?: string;
  staticValue?: string;
  duration?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const [display, setDisplay] = useState("0");

  useEffect(() => {
    if (!inView || staticValue !== undefined) return;
    const controls = animate(0, value, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setDisplay(String(Math.round(v))),
    });
    return () => controls.stop();
  }, [inView, value, duration, staticValue]);

  return (
    <span ref={ref}>
      {staticValue !== undefined ? staticValue : `${prefix}${display}${suffix}`}
    </span>
  );
}
