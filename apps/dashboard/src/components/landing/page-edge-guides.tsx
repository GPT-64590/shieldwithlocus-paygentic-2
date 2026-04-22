/**
 * Full-page outer edge guides. Two thin vertical lines at the left and right
 * edges of the max-w-7xl content column, running from top of page to bottom.
 * Absolute-positioned inside a `relative` page wrapper.
 */
export function PageEdgeGuides() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 z-0 hidden lg:block"
    >
      <div className="relative mx-auto h-full w-full max-w-7xl">
        <div className="absolute inset-y-0 left-0 w-px bg-border/50" />
        <div className="absolute inset-y-0 right-0 w-px bg-border/50" />
      </div>
    </div>
  );
}
