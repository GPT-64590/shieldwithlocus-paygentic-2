import type { Metadata } from "next";
import { CommandCenterClient, type CommandCenterBootstrap } from "@/components/command-center/command-center-client";
import { agentGet } from "@/lib/agent-client";
import type { KpiData, SeverityCounts } from "@/components/command-center/kpi-strip";

export const metadata: Metadata = {
  title: "Command Center — ShieldWithLocus",
};

export const dynamic = "force-dynamic";

type RawIncident = {
  severity?: string;
  status?: string;
  serviceId?: string;
  service_id?: string;
  openedAt?: string;
  opened_at?: string;
};

function emptyKpi(): KpiData {
  return {
    severity: { critical: 0, high: 0, medium: 0, low: 0 },
    mttdMs: null,
    actionsAuto: 0,
    actionsPending: 0,
    servicesWatched: 0,
    underAttack: 0,
  };
}

function bucket(sev: string | undefined): keyof SeverityCounts | null {
  if (!sev) return null;
  const s = sev.toUpperCase();
  if (s === "CRITICAL" || s === "EXPOSURE") return "critical";
  if (s === "HIGH") return "high";
  if (s === "MEDIUM") return "medium";
  if (s === "LOW" || s === "INFO") return "low";
  return null;
}

async function loadBootstrap(): Promise<CommandCenterBootstrap> {
  try {
    const [{ services }, { incidents }] = await Promise.all([
      agentGet<{ services: unknown[] }>("/api/services").catch(() => ({ services: [] })),
      agentGet<{ incidents: RawIncident[] }>("/api/incidents").catch(() => ({ incidents: [] })),
    ]);

    const kpi = emptyKpi();
    kpi.servicesWatched = services.length;

    const fiveMinAgo = Date.now() - 5 * 60_000;
    const underAttack = new Set<string>();

    for (const i of incidents) {
      const status = (i.status ?? "open").toLowerCase();
      const isOpen = status === "open" || status === "contained";
      const b = bucket(i.severity);
      if (isOpen && b) kpi.severity[b]++;

      const opened = new Date(i.openedAt ?? i.opened_at ?? 0).getTime();
      if (opened >= fiveMinAgo) {
        const svc = i.serviceId ?? i.service_id;
        if (svc) underAttack.add(svc);
      }
    }
    kpi.underAttack = underAttack.size;

    return { kpi };
  } catch {
    return { kpi: emptyKpi() };
  }
}

export default async function CommandCenterPage() {
  const boot = await loadBootstrap();
  return <CommandCenterClient bootstrap={boot} />;
}
