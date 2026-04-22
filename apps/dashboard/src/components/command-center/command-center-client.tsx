"use client";

import { useEffect, useState } from "react";
import { CommandHeader } from "./command-header";
import { KpiStrip, type KpiData } from "./kpi-strip";
import { IncidentsTable } from "./incidents-table";
import { LogTerminal } from "./log-terminal";
import { AnalystPanel } from "./analyst-panel";

export type CommandCenterBootstrap = {
  kpi: KpiData;
};

export function CommandCenterClient({
  bootstrap,
}: {
  bootstrap: CommandCenterBootstrap;
}) {
  const [kpi, setKpi] = useState<KpiData>(bootstrap.kpi);
  const [agentHealthy, setAgentHealthy] = useState<boolean | null>(null);

  // Poll KPIs every 8s. SSE-driven refresh would be nicer; polling is fine for now.
  useEffect(() => {
    let mounted = true;

    async function refreshKpi() {
      try {
        const [svcRes, incRes] = await Promise.all([
          fetch("/api/agent/api/services", { cache: "no-store" }),
          fetch("/api/agent/api/incidents", { cache: "no-store" }),
        ]);
        if (!mounted) return;

        const servicesOk = svcRes.ok;
        const incidentsOk = incRes.ok;

        setAgentHealthy(servicesOk && incidentsOk);

        const services = servicesOk ? ((await svcRes.json()) as { services: unknown[] }).services : [];
        const incidents = incidentsOk
          ? ((await incRes.json()) as {
              incidents: Array<{
                severity?: string;
                status?: string;
                serviceId?: string;
                service_id?: string;
                openedAt?: string;
                opened_at?: string;
              }>;
            }).incidents
          : [];

        const next: KpiData = {
          severity: { critical: 0, high: 0, medium: 0, low: 0 },
          mttdMs: null,
          actionsAuto: 0,
          actionsPending: 0,
          servicesWatched: services.length,
          underAttack: 0,
        };

        const fiveMinAgo = Date.now() - 5 * 60_000;
        const underAttackSet = new Set<string>();

        for (const i of incidents) {
          const status = (i.status ?? "open").toLowerCase();
          const isOpen = status === "open" || status === "contained";
          const sev = (i.severity ?? "").toUpperCase();
          if (isOpen) {
            if (sev === "CRITICAL" || sev === "EXPOSURE") next.severity.critical++;
            else if (sev === "HIGH") next.severity.high++;
            else if (sev === "MEDIUM") next.severity.medium++;
            else if (sev === "LOW" || sev === "INFO") next.severity.low++;
          }

          const opened = new Date(i.openedAt ?? i.opened_at ?? 0).getTime();
          if (opened >= fiveMinAgo) {
            const svc = i.serviceId ?? i.service_id;
            if (svc) underAttackSet.add(svc);
          }
        }
        next.underAttack = underAttackSet.size;

        setKpi(next);
      } catch {
        if (mounted) setAgentHealthy(false);
      }
    }

    refreshKpi();
    const id = setInterval(refreshKpi, 8000);

    // Refresh immediately when the stream fires an incident event
    const es = new EventSource("/api/agent/api/stream");
    es.onmessage = (e) => {
      try {
        const ev = JSON.parse(e.data);
        if (
          ev?.type === "incident_opened" ||
          ev?.type === "incident_updated"
        ) {
          refreshKpi();
        }
      } catch {}
    };

    return () => {
      mounted = false;
      clearInterval(id);
      es.close();
    };
  }, []);

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-hidden">
      <CommandHeader agentHealthy={agentHealthy} />
      <KpiStrip data={kpi} />
      <div className="min-h-0 flex-1 overflow-hidden">
        <IncidentsTable />
      </div>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <LogTerminal />
        <AnalystPanel />
      </div>
    </div>
  );
}
