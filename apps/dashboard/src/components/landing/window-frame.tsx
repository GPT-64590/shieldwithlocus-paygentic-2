import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * macOS-style window chrome. Three traffic lights on the left, optional
 * title/URL bar. Use `variant="browser"` for a browser-style address bar
 * or `variant="terminal"` for a dark terminal frame.
 */
export function WindowFrame({
  children,
  title,
  variant = "browser",
  className,
  contentClassName,
}: {
  children: ReactNode;
  title?: string;
  variant?: "browser" | "terminal" | "app";
  className?: string;
  contentClassName?: string;
}) {
  const chromeBg =
    variant === "terminal"
      ? "bg-[#0d0d0e]"
      : variant === "browser"
        ? "bg-card"
        : "bg-card";

  return (
    <div
      className={cn(
        "overflow-hidden border border-border bg-background shadow-[0_40px_60px_-20px_rgba(0,0,0,0.6)]",
        className,
      )}
    >
      {/* Title bar */}
      <div className={cn("flex h-9 items-center gap-3 border-b border-border px-3", chromeBg)}>
        {/* Traffic lights */}
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
        </div>
        {/* Center label */}
        {title ? (
          <div
            className={cn(
              "flex-1 truncate text-center type-caption",
              variant === "terminal" ? "font-mono text-muted-foreground" : "text-muted-foreground",
            )}
          >
            {title}
          </div>
        ) : (
          <div className="flex-1" />
        )}
        <div className="w-10" />
      </div>
      <div className={cn(contentClassName)}>{children}</div>
    </div>
  );
}
