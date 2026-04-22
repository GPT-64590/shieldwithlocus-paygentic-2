import { cn } from "@/lib/utils";

type Position = "top-left" | "top-right" | "bottom-left" | "bottom-right";

/**
 * Inward-pointing L-bracket corner marker (Vercel-style).
 * Sits flush on the block corner; both arms extend inward along the two edges.
 */
export function CornerCross({
  position,
  size = 15,
  className,
}: {
  position: Position;
  size?: number;
  className?: string;
}) {
  const base = "absolute pointer-events-none z-10";
  const posClass = {
    "top-left": "-left-px -top-px",
    "top-right": "-right-px -top-px",
    "bottom-left": "-left-px -bottom-px",
    "bottom-right": "-right-px -bottom-px",
  }[position];

  // Each bracket: one horizontal + one vertical arm, both anchored at the corner
  // pointing inward. Rotate to place each corner correctly.
  const rotations = {
    "top-left": "",
    "top-right": "scale-x-[-1]",
    "bottom-left": "scale-y-[-1]",
    "bottom-right": "rotate-180",
  }[position];

  return (
    <span
      aria-hidden
      className={cn(base, posClass, className)}
      style={{ width: size, height: size }}
    >
      <span className={cn("block h-full w-full", rotations)}>
        {/* horizontal arm pointing right from corner */}
        <span
          className="absolute bg-primary"
          style={{ left: 0, top: 0, width: size, height: 1 }}
        />
        {/* vertical arm pointing down from corner */}
        <span
          className="absolute bg-primary"
          style={{ left: 0, top: 0, width: 1, height: size }}
        />
      </span>
    </span>
  );
}
