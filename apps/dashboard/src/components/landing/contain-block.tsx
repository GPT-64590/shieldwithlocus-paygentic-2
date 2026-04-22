import { Clock, Undo, UserCheck } from "lucide-react";
import { WindowFrame } from "./window-frame";
import { Reveal } from "./reveal";

const POINTS = [
  {
    icon: Clock,
    title: "Scale-to-zero in seconds",
    body: "High-severity incidents park the container via the deploy API. Traffic halts; forensic state survives.",
  },
  {
    icon: Undo,
    title: "Reversible by default",
    body: "Rollback to the last healthy deployment when one exists. No data loss, no rebuild, no manual intervention.",
  },
  {
    icon: UserCheck,
    title: "Human-gated destructive actions",
    body: "Rebuild, secret rotation, and teardown require explicit approval with a bounded expiry window.",
  },
];

export function ContainBlock() {
  return (
    <section id="contain" className="border-b border-border">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-12 px-6 py-24 lg:grid-cols-[1fr_1.25fr]">
        <Reveal>
          <div className="space-y-8 lg:py-4">
            <div>
              <div className="type-caption text-muted-foreground">Containment</div>
              <h2 className="mt-2 type-display-lg text-foreground">
                Safety-first <span className="font-editorial italic">by construction.</span>
              </h2>
              <p className="mt-4 type-body-lg text-muted-foreground">
                Automated response is limited to reversible moves. Anything that destroys forensic
                state requires a human on the button.
              </p>
            </div>
            <ul className="space-y-6">
              {POINTS.map((p) => (
                <li key={p.title} className="flex gap-4">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center border border-border bg-card text-primary">
                    <p.icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </div>
                  <div>
                    <div className="type-body text-foreground">{p.title}</div>
                    <div className="mt-1 type-body-sm leading-relaxed text-muted-foreground">
                      {p.body}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </Reveal>

        <Reveal delay={0.12}>
          <WindowFrame title="response/contain.ts" variant="terminal">
            <pre className="type-mono overflow-x-auto bg-[#0d0d0e] p-5 text-xs leading-relaxed text-foreground">
{`// 1. Scale-to-zero — reversible, instant
await endpoints.scaleToZero(service.id);

// 2. Rollback if a healthy prior deploy exists
const { deployments } = await endpoints
  .listDeployments(service.id);
const prior = deployments.find(d => d.status === 'healthy');
if (prior) await endpoints.rollback(prior.id);

// 3. Audit every action — typed + traceable
await audit.write({
  incidentId,
  actionKind: 'scale_to_zero',
  actorKind: 'agent',
});`}
            </pre>
          </WindowFrame>
        </Reveal>
      </div>
    </section>
  );
}
