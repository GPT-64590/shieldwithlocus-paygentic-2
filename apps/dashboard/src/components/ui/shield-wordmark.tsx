import type { SVGProps } from "react";

/**
 * ShieldMark — ShieldWithLocus primary glyph.
 * Pentagonal shield silhouette with a minimal lock inside (shackle + body +
 * keyhole). Reads as "shield + security" at any size.
 */
export function ShieldMark({
  size = 20,
  strokeWidth = 1.5,
  ...rest
}: { size?: number; strokeWidth?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {/* Pentagonal shield outline */}
      <path d="M12 2.5 L20 6 V12 C20 17 16.5 20 12 21.5 C7.5 20 4 17 4 12 V6 Z" />
      {/* Lock shackle — the arc on top */}
      <path d="M10 11.5 V10 A2 2 0 0 1 14 10 V11.5" />
      {/* Lock body — the rectangle */}
      <rect x="9" y="11.5" width="6" height="5" rx="0.75" />
      {/* Keyhole */}
      <circle cx="12" cy="14" r="0.7" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * ShieldGlyph — traditional shield-with-check, kept for legacy surfaces
 * (favicon, fallback) until fully migrated.
 */
export function ShieldGlyph({
  size = 16,
  strokeWidth = 1.75,
  ...rest
}: { size?: number; strokeWidth?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      <path d="M12 2.5 4.5 5.3v6.2c0 4.7 3 8.9 7.5 10.5 4.5-1.6 7.5-5.8 7.5-10.5V5.3L12 2.5Z" />
      <path d="m9 12 2.25 2.25L15 10.5" />
    </svg>
  );
}
