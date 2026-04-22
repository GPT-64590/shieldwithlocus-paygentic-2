export function LogLineRow({
  ts,
  line,
  matchedIocId,
}: {
  ts: string;
  line: string;
  matchedIocId?: string | null;
}) {
  return (
    <div className="grid grid-cols-[140px_1fr] gap-3 border-b border-border py-1.5 type-mono text-xs">
      <span className="text-muted-foreground">{ts}</span>
      <span className={matchedIocId ? 'text-destructive' : 'text-foreground'}>
        {line}
      </span>
    </div>
  );
}
