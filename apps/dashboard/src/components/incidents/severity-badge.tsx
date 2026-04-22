import type { Severity } from '@shield/shared';
import { cn } from '@/lib/utils';

const STYLES: Record<Severity, string> = {
  INFO: 'bg-muted text-muted-foreground',
  LOW: 'bg-muted text-foreground',
  MEDIUM: 'bg-[#facc15]/15 text-[#facc15]',
  HIGH: 'bg-destructive/20 text-destructive',
  CRITICAL: 'bg-destructive/30 text-destructive border border-destructive/60',
  EXPOSURE: 'bg-[#e8dfc4] text-[#0f0f10]',
};

export function SeverityBadge({ severity }: { severity: Severity }) {
  return (
    <span
      className={cn(
        'rounded-full px-2 py-0.5 type-caption tracking-wider',
        STYLES[severity],
      )}
    >
      {severity}
    </span>
  );
}
