import { notFound } from 'next/navigation';
import { agentGet } from '@/lib/agent-client';
import { SeverityBadge } from '@/components/incidents/severity-badge';
import { IncidentTimeline } from '@/components/incidents/incident-timeline';
import { LogLineRow } from '@/components/incidents/log-line-row';
import { RemediationChecklist } from '@/components/incidents/remediation-checklist';
import { SuggestedIocCard } from '@/components/incidents/suggested-ioc-card';
import { ContainmentActions } from '@/components/incidents/containment-actions';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function IncidentDetailPage({ params }: PageProps) {
  const { id } = await params;

  let data: {
    incident: any;
    evidence: any[];
    audit: any[];
    suggestedIocs: any[];
  };

  try {
    data = await agentGet<{
      incident: any;
      evidence: any[];
      audit: any[];
      suggestedIocs: any[];
    }>(`/api/incidents/${id}`);
  } catch {
    notFound();
  }

  if (!data!.incident) notFound();

  const { incident, evidence, audit, suggestedIocs } = data!;
  const cls = incident.classification as any;
  const remed = incident.remediation as any;
  const timeline = incident.timeline as Array<{ ts: string; event: string }> | undefined;

  return (
    <article className="space-y-8">
      {/* Header band */}
      <header className="flex flex-wrap items-start gap-4">
        <SeverityBadge severity={incident.severity} />
        <div className="min-w-0 flex-1">
          <h1 className="type-display-lg">{cls?.attack_type ?? 'Incident'}</h1>
          <p className="type-body-sm text-muted-foreground">
            Opened {new Date(incident.openedAt ?? incident.opened_at).toLocaleString()} ·{' '}
            {cls?.likely_source ?? 'source unknown'} · status{' '}
            <span className="text-foreground">{incident.status ?? 'open'}</span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <ContainmentActions incidentId={id} status={incident.status ?? 'open'} />
          <a
            href={`/api/agent/api/incidents/${id}/export`}
            className="link-lime type-body-sm"
            download
          >
            Export as Markdown ↓
          </a>
        </div>
      </header>

      {/* Classification */}
      {cls && (
        <section className="space-y-2">
          <h2 className="type-heading font-editorial italic">Classification</h2>
          <p className="type-body">{cls.impact_assessment}</p>
          <p className="type-body-sm text-muted-foreground">
            Confidence: <span className="text-foreground">{cls.confidence}</span>
          </p>
          {incident.executive_summary ?? incident.executiveSummary ? (
            <p className="type-body text-muted-foreground border-l-2 border-primary pl-4">
              {incident.executive_summary ?? incident.executiveSummary}
            </p>
          ) : null}
        </section>
      )}

      {/* Timeline */}
      {timeline && timeline.length > 0 && (
        <section className="space-y-3">
          <h2 className="type-heading">Timeline</h2>
          <IncidentTimeline items={timeline} />
        </section>
      )}

      {/* Actions taken */}
      <section className="space-y-3">
        <h2 className="type-heading">Actions taken</h2>
        {audit.length === 0 ? (
          <p className="type-body-sm text-muted-foreground">No actions recorded.</p>
        ) : (
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-border text-left type-caption text-muted-foreground">
                <th className="pb-2 font-medium">When</th>
                <th className="pb-2 font-medium">Action</th>
                <th className="pb-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {audit.map((a: any) => (
                <tr key={a.id} className="border-b border-border">
                  <td className="py-1.5 type-mono text-xs text-muted-foreground">
                    {new Date(a.created_at ?? a.createdAt).toLocaleTimeString()}
                  </td>
                  <td className="py-1.5">{a.action_kind ?? a.actionKind}</td>
                  <td className="py-1.5 type-body-sm">
                    {a.error_message ?? a.errorMessage ? (
                      <span className="text-destructive">failed</span>
                    ) : (
                      <span className="text-[#4ade80]">ok</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* Evidence */}
      <section className="space-y-2">
        <h2 className="type-heading">Evidence</h2>
        {evidence.length === 0 ? (
          <p className="type-body-sm text-muted-foreground">No evidence captured.</p>
        ) : (
          <details>
            <summary className="cursor-pointer text-sm text-muted-foreground hover:text-foreground">
              Show {evidence.length} log line{evidence.length !== 1 ? 's' : ''}
            </summary>
            <div className="mt-2 max-h-96 overflow-auto border border-border p-3">
              {evidence.map((e: any) => (
                <LogLineRow
                  key={e.id}
                  ts={e.log_ts ?? e.logTs ?? ''}
                  line={e.log_line ?? e.logLine ?? ''}
                  matchedIocId={e.matched_ioc_id ?? e.matchedIocId}
                />
              ))}
            </div>
          </details>
        )}
      </section>

      {/* Remediation */}
      {remed && (
        <section className="space-y-3">
          <h2 className="type-heading">Remediation</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {remed.immediate?.length > 0 && (
              <RemediationChecklist title="Immediate" items={remed.immediate} />
            )}
            {remed.short_term?.length > 0 && (
              <RemediationChecklist title="Short term" items={remed.short_term} />
            )}
            {remed.preventive?.length > 0 && (
              <RemediationChecklist title="Preventive" items={remed.preventive} />
            )}
          </div>
        </section>
      )}

      {/* AI-suggested IOC */}
      {suggestedIocs.length > 0 && (
        <section className="space-y-3">
          <h2 className="type-heading">AI-suggested IOC</h2>
          {suggestedIocs.map((s: any) => (
            <SuggestedIocCard
              key={s.id}
              incidentId={id}
              iocId={s.id}
              regex={s.regex ?? ''}
              rationale={s.rationale ?? ''}
              category={s.category ?? ''}
            />
          ))}
        </section>
      )}
    </article>
  );
}
