"use client";

import { HelpCircle } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/**
 * Small muted ? icon that reveals an explanatory tooltip on hover.
 * Use for column headers, metric labels, and any piece of security terminology
 * that a judge/newcomer might not recognize.
 */
export function HelperIcon({
  label,
  children,
  side = "top",
  align = "center",
  className,
}: {
  /** Optional short title shown bold at the top of the tooltip */
  label?: string;
  /** Body content — single sentence is ideal */
  children: React.ReactNode;
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
  className?: string;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            aria-label={typeof label === "string" ? `What is ${label}?` : "More info"}
            className={cn(
              "inline-flex h-3.5 w-3.5 items-center justify-center text-muted-foreground/60 transition-colors hover:text-foreground focus:text-foreground focus:outline-none",
              className,
            )}
          >
            <HelpCircle className="h-3 w-3" strokeWidth={1.75} />
          </button>
        }
      />
      <TooltipContent side={side} align={align} sideOffset={6} className="max-w-xs">
        <div className="space-y-1">
          {label ? <div className="font-medium">{label}</div> : null}
          <div className="opacity-90">{children}</div>
        </div>
      </TooltipContent>
    </Tooltip>
  );
}
