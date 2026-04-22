"use client";

import { ShieldMark } from "@/components/ui/shield-wordmark";

/**
 * Hero visual. Soft bottom-fade lime scanner with a large centered shield.
 * Motion: alternating scanlines — horizontal sweep (top → bottom), then
 * vertical sweep (left → right), never both at once.
 */
export function HeroVisual() {
  return (
    <div className="relative h-full min-h-[440px] w-full overflow-hidden">
      {/* Scanner gradient: bottom fade */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2"
        style={{
          background:
            "linear-gradient(180deg, transparent 0%, rgba(215,255,75,0.06) 50%, rgba(215,255,75,0.16) 100%)",
        }}
      />

      {/* Horizontal scanline: sweeps top → bottom (first half of cycle) */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-px shield-scanline-h"
        style={{
          background:
            "linear-gradient(to right, transparent 0%, rgba(215,255,75,0.7) 50%, transparent 100%)",
        }}
      />

      {/* Vertical scanline: sweeps left → right (second half of cycle) */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-0 w-px shield-scanline-v"
        style={{
          background:
            "linear-gradient(to bottom, transparent 0%, rgba(215,255,75,0.7) 50%, transparent 100%)",
        }}
      />

      {/* Large centered shield */}
      <div className="absolute inset-0 flex items-center justify-center">
        <ShieldMark
          size={200}
          className="text-primary md:h-[240px] md:w-[240px]"
          strokeWidth={1.1}
        />
      </div>
    </div>
  );
}
