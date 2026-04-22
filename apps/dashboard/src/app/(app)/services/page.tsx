import { agentGet } from '@/lib/agent-client';
import { ServiceTable, type Row } from '@/components/services/service-table';
import type { Autonomy } from '@shield/shared';

export const dynamic = 'force-dynamic';

interface RawService {
  id: string;
  name: string;
  autonomy: Autonomy;
  monitoring: boolean;
  locusServiceId: string;
  lastEventAt?: string | null;
}

interface RawIncident {
  id: string;
  status?: string;
  serviceId?: string;
  service_id?: string;
  openedAt?: string;
  opened_at?: string;
}

const DAYS = 7;

function incServiceId(i: RawIncident): string | undefined {
  return i.serviceId ?? i.service_id;
}

function computeSeries(incidents: RawIncident[], serviceId: string): number[] {
  const buckets = new Array(DAYS).fill(0) as number[];
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  for (const i of incidents) {
    if (incServiceId(i) !== serviceId) continue;
    const t = new Date(i.openedAt ?? i.opened_at ?? 0).getTime();
    if (!t) continue;
    const ageDays = Math.floor((now - t) / dayMs);
    if (ageDays < 0 || ageDays >= DAYS) continue;
    const idx = DAYS - 1 - ageDays;
    buckets[idx] = (buckets[idx] ?? 0) + 1;
  }
  return buckets;
}

function countOpen(incidents: RawIncident[], serviceId: string): number {
  let n = 0;
  for (const i of incidents) {
    if (incServiceId(i) !== serviceId) continue;
    const s = (i.status ?? 'open').toLowerCase();
    if (s === 'open' || s === 'contained') n++;
  }
  return n;
}

export default async function ServicesPage() {
  let services: RawService[] = [];
  let incidents: RawIncident[] = [];
  try {
    const [svcRes, incRes] = await Promise.all([
      agentGet<{ services: RawService[] }>('/api/services'),
      agentGet<{ incidents: RawIncident[] }>('/api/incidents').catch(() => ({ incidents: [] })),
    ]);
    services = svcRes.services ?? [];
    incidents = incRes.incidents ?? [];
  } catch {
    // agent not reachable
  }

  const rows: Row[] = services.map((s) => ({
    id: s.id,
    name: s.name,
    autonomy: s.autonomy,
    monitoring: s.monitoring,
    locusServiceId: s.locusServiceId,
    lastEventAt: s.lastEventAt,
    openIncidents: countOpen(incidents, s.id),
    series7d: computeSeries(incidents, s.id),
  }));

  return (
    <div className="w-full min-w-0 space-y-4">
      <header className="space-y-1">
        <h1 className="type-heading text-foreground">Services</h1>
        <p className="text-[12.5px] text-muted-foreground">
          Locus services being monitored by ShieldWithLocus.
        </p>
      </header>
      <ServiceTable rows={rows} />
    </div>
  );
}
