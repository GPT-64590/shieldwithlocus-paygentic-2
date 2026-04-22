/**
 * 12-column vertical ruler rendered as a real CSS grid. Aligns exactly with
 * any sibling section using `grid-cols-12` + col-span units (e.g. product
 * tiles at col-span-4 each place dividers at column 5 and 9 — same as
 * guides 4 and 8 in this overlay). No percentage math → no subpixel drift.
 */
export function GridOverlay() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 z-0 hidden lg:block"
    >
      <div className="relative mx-auto grid h-full w-full max-w-7xl grid-cols-12 border-r border-border/40">
        {Array.from({ length: 12 }).map((_, i) => (
          <div key={i} className="border-l border-border/40" />
        ))}
      </div>
    </div>
  );
}
