"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

const QA: Array<{ q: string; a: string }> = [
  {
    q: "Do I need to connect a real Locus workspace to see Shield in action?",
    a: "No. Sign in with the demo account and the Command Center fires attacks against a pre-deployed target service on our BuildWithLocus workspace. Every incident in the live feed is a real Locus log line, matched in real time.",
  },
  {
    q: "How is this different from a WAF?",
    a: "Shield runs inside your observability layer, not in front of your HTTP traffic. It sees what your app sees — including query errors, stack traces, credential prints, and subprocess exits. Attacks that never reach the edge (RCE already inside, secret leak to stdout, miner subprocess) are invisible to a WAF but load-bearing for Shield.",
  },
  {
    q: "Why regex first? Why not just feed everything to an LLM?",
    a: "Cost and latency. A persistent analyst on the log stream would cost $40+ per service per month and add 1–3 seconds of detection delay. Regex catches known patterns for free in <1ms; the analyst only runs once per confirmed incident, with a fixed, bounded context.",
  },
  {
    q: "Can Shield take destructive actions autonomously?",
    a: "No. Scale-to-zero and rollback are reversible — those fire on HIGH severity without approval. Rebuild, secret rotation, and teardown all require an explicit human ack, with a 15-minute approval window before auto-expiry.",
  },
  {
    q: "Where does my Locus API key live?",
    a: "Encrypted at rest with AES-256-GCM using a per-workspace key you control via ENCRYPTION_KEY. The agent exchanges it for a 30-day JWT and auto-refreshes every 24 hours. Your key is never logged, never shared, and never sent to any third party.",
  },
  {
    q: "What are Shield's blindspots?",
    a: "Silent exploits that suppress stderr, network-level attacks with no log signature, container escapes below the log layer, and blind SQL injection with no errors. Shield watches logs — if the attack is invisible to your logs, it's invisible to Shield. We document these honestly rather than pretend otherwise.",
  },
];

export function FAQ() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section id="faq" className="border-b border-border">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-12 px-6 py-24 lg:grid-cols-[1fr_1.6fr]">
        <div>
          <h2 className="type-display-lg text-foreground">
            Frequently <span className="font-editorial italic">asked</span>
            <br />
            questions.
          </h2>
        </div>
        <div className="divide-y divide-border border-y border-border">
          {QA.map((item, i) => {
            const isOpen = open === i;
            return (
              <button
                type="button"
                key={item.q}
                onClick={() => setOpen(isOpen ? null : i)}
                className="block w-full text-left"
              >
                <div className="flex items-center justify-between gap-4 py-5">
                  <span className="type-body text-foreground">{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${
                      isOpen ? "rotate-180" : ""
                    }`}
                    strokeWidth={1.75}
                  />
                </div>
                {isOpen ? (
                  <p className="max-w-3xl pb-6 type-body-sm leading-relaxed text-muted-foreground">
                    {item.a}
                  </p>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
