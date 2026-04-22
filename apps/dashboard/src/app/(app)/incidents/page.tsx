import { agentGet } from '@/lib/agent-client';
import { IncidentsTable } from '@/components/incidents/incidents-table';

export const dynamic = 'force-dynamic';

type RawIncident = Parameters<typeof IncidentsTable>[0]['initial'][number];

export default async function IncidentsPage({
  searchParams,
}: {
  searchParams: Promise<{ severity?: string }>;
}) {
  const { severity } = await searchParams;
  const filter = normalizeFilter(severity);

  let incidents: RawIncident[] = [];
  try {
    const data = await agentGet<{ incidents: RawIncident[] }>('/api/incidents');
    incidents = data.incidents ?? [];
  } catch {
    // agent unreachable — render empty
  }

  return (
    <div className="w-full min-w-0 space-y-4">
      <header className="space-y-1">
        <h1 className="type-heading text-foreground">Incidents</h1>
        <p className="text-[12.5px] text-muted-foreground">
          Live feed from all monitored services.
        </p>
      </header>
      <IncidentsTable initial={incidents} defaultFilter={filter} />
    </div>
  );
}

function normalizeFilter(raw: string | undefined): string {
  if (!raw) return 'all';
  const lower = raw.toLowerCase();
  if (['all', 'open', 'critical', 'high', 'medium', 'low'].includes(lower)) return lower;
  return 'all';
}
