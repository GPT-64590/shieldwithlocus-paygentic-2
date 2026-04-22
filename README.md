<div align="center">

# ShieldWithLocus

**Runtime security for every service on BuildWithLocus — live log detection, AI-authored incident reports, reversible containment through the deploy API you already use to ship.**

[![Built on BuildWithLocus](https://img.shields.io/badge/Built%20on-BuildWithLocus-d7ff4b?style=flat-square&labelColor=0f0f10)](https://buildwithlocus.com)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-black?style=flat-square)](https://nextjs.org)
[![Node 20 + Hono](https://img.shields.io/badge/Agent-Node%2020%20%2B%20Hono-3178c6?style=flat-square)](https://hono.dev)
[![Postgres addon](https://img.shields.io/badge/Storage-Locus%20Postgres%20addon-336791?style=flat-square)](https://buildwithlocus.com)
[![Gemini 3.1 streaming](https://img.shields.io/badge/AI-Gemini%203.1%20Flash%20Lite%20%28streaming%29-4285f4?style=flat-square)](https://ai.google.dev)
[![Paygentic Hackathon 2026](https://img.shields.io/badge/Paygentic-Hackathon%202026%20%C2%B7%20Build%20track-d7ff4b?style=flat-square&labelColor=0f0f10)](https://buildwithlocus.com)

### → [shieldwithlocus.v1c.dev](https://shieldwithlocus.v1c.dev)

Click **"Use demo account"** on the login page, or use:
`demo@shieldwithlocus.local` / `demo1234`

</div>

> Shield is a runtime-security watchdog that rides alongside your BuildWithLocus services. It subscribes to their live log streams, spots attacks through a regex-first IOC engine, asks a streaming AI analyst to explain what happened, and — if you let it — contains the blast radius by scaling the service to zero and rolling back through the same deploy API you pushed the service with. Submitted to the **Paygentic Hackathon 2026 — Build track** by team **@Athena19**.

> [!IMPORTANT]
> **Hackathon build — shared demo environment.** Every account on the live site currently sees the same incidents, logs, and simulate actions pointed at a single shared `shield-demo-vulnerable` service on the operator's Locus workspace. Per-account workspace scoping (so you could point Shield at *your own* services) is on the post-hackathon roadmap — the architecture is ready (per-workspace orchestrator, encrypted per-user Locus keys, workspace-scoped DB rows), but the dashboard queries and simulate routes still read from the shared dataset. Treat the `/settings/connect-locus` page as read-only for now.

---

### Contents

1. [Built on BuildWithLocus — integration depth](#1-built-on-buildwithlocus--integration-depth)
2. [Detection pipeline](#2-detection-pipeline)
3. [AI analyst — streaming incident reports](#3-ai-analyst--streaming-incident-reports)
4. [Reversible containment](#4-reversible-containment)
5. [Data model (Postgres)](#5-data-model-postgres)
6. [Security](#6-security)
7. [Tech stack](#7-tech-stack)
8. [Local development](#8-local-development)
9. [Deployment — on Locus itself](#9-deployment--on-locus-itself)
10. [What we built](#10-what-we-built)
11. [Known constraints](#11-known-constraints)
12. [Where this could go](#12-where-this-could-go)
13. [Monetization strategy](#13-monetization-strategy)

---

## 1. Built on BuildWithLocus — integration depth

ShieldWithLocus uses **8 distinct Locus Build endpoints** to power the full detect-report-contain loop. Every endpoint is load-bearing; none are decorative.

| # | Capability | Locus endpoint | Where it lives |
|---|---|---|---|
| 1 | **Live log stream** (the heart of detection) | `GET /v1/services/:id/logs?follow=true` (SSE) | `packages/locus-client/src/sse.ts` → `apps/agent/src/monitoring/workspace-orchestrator.ts` |
| 2 | **JWT exchange** for the workspace-scoped token | `POST /v1/auth/exchange` | `packages/locus-client/src/auth.ts` (`exchangeKeyForJwt`) |
| 3 | **Service discovery** for the demo workspace seed | `GET /v1/services/:id` | `apps/agent/src/jobs/seed-demo-workspace.ts` |
| 4 | **Scale-to-zero containment** (reversible, instant) | `PATCH /v1/services/:id` with `runtime: { minInstances: 0, maxInstances: 0 }` | `packages/locus-client/src/endpoints.ts` (`scaleToZero`) |
| 5 | **Rollback to last healthy deployment** | `POST /v1/deployments/:id/rollback` | `apps/agent/src/response/contain.ts` |
| 6 | **Restart without code change** | `POST /v1/services/:id/restart` | `apps/agent/src/routes/actions.ts` |
| 7 | **Disable auto-deploy** on Paranoid autonomy | `PATCH /v1/services/:id` with `autoDeploy: false` | `apps/agent/src/response/executor.ts` |
| 8 | **Operator-set service vars** for the demo seed | `PATCH /v1/variables/service/:id` | Operator bootstrap (one-time setup) |

Plus **BYOD custom domain** through `POST /v1/domains` + `POST /v1/domains/:id/attach` and a **Locus Postgres addon** provisioned through the platform UI — Shield itself ships on the same BuildWithLocus that it monitors. It's dogfood: if Locus has an incident, Shield sees it, in the same dashboard.

All Locus calls go through a typed client at `packages/locus-client/src/` with uniform auth, retry, and JWT-refresh on 401. The SSE subscriber reconnects with exponential backoff (1s / 3s / 9s / 27s / 60s) so transient platform blips never silently drop monitoring.

### SSE log stream — full lifecycle

`GET /v1/services/:id/logs?follow=true` is the load-bearing endpoint. On connect, Locus sends a `{"type":"connected", ...}` handshake event, then streams every stdout/stderr line as `{"type":"log", "timestamp":..., "message":...}`. Our subscriber pipes each event through a per-service Promise queue (`apps/agent/src/monitoring/workspace-orchestrator.ts`) so concurrent lines can't race the "open or extend incident" check — without that queue, a single 50-line brute-force burst opened 50 duplicate incidents. With it, the burst collapses to one.

Reconnect semantics matter: if the connection drops, the subscriber retries on the backoff schedule above, and the token supplier re-reads the encrypted JWT from Postgres each attempt so scheduled rotations (every 24h via `startJwtRefreshLoop`) propagate transparently — no full agent restart needed.

### Containment — the scale-to-zero + rollback chain

The hardest-working pair of endpoints is `scaleToZero` + `rollback`. Their ordering is load-bearing:

1. **`PATCH /v1/services/:id` with `runtime: {min:0, max:0}`** lands immediately. Traffic stops, attacker loses their foothold.
2. **Pick a rollback target** from `GET /v1/deployments/service/:id` — the most recent prior deployment that is `healthy` AND has an `imageUri` (so we don't rollback *into* a broken past).
3. **`POST /v1/deployments/:id/rollback`** with a reason string — Locus promotes that image to a new deployment.

If step 2 finds no clean target, we degrade gracefully to `paused_no_target` — service is still scale-to-zero'd (safe), and the operator sees an actionable "no rollback target available" status in the incident detail. Every step writes a row to `audit_log` with `actor_kind` (`agent` or `user`) so the full response chain is replayable post-incident.

### Auto-deploy disable — Paranoid autonomy

On Paranoid autonomy, HIGH+ incidents additionally fire `PATCH /v1/services/:id` with `autoDeploy: false`. This stops the CI loop: an attacker who got RCE and somehow pushed to a connected Git remote can't auto-redeploy their payload back into place. Re-enabling is one API call away once the operator reviews the incident.

---

## 2. Detection pipeline

Each monitored service gets a `WorkspaceOrchestrator` runtime with a per-service 500-line / 60-second-window `RingBuffer` (`apps/agent/src/detection/buffer.ts`) and a compiled set of regex patterns grouped by IOC category.

```
   Locus service (demo-vulnerable)
            │
            │  stdout line
            ▼
   ┌────────────────────────┐
   │ SseSubscriber          │  reconnecting SSE client
   │ /v1/services/:id/logs  │  (packages/locus-client/src/sse.ts)
   └────────┬───────────────┘
            │ ev.message
            ▼
   ┌────────────────────────┐
   │ handleLogLineInner()   │  per-service Promise queue
   │                        │  → matchLine(message, patterns)
   └────────┬───────────────┘
            │
            ├── fan-out: publishEvent({type:"log_line", …})  → dashboard terminal
            │
            ▼   hits.length > 0
   ┌────────────────────────┐
   │ RingBuffer.countByCategory(60s)             │
   │ → evaluateSeverity(hits, counts)            │
   │ rules per spec §5.3:                        │
   │   secret_exposure    → EXPOSURE             │
   │   malware_deploy     → CRITICAL             │
   │   rce_probe  ≥ 3     → HIGH                 │
   │   rce_probe  1-2     → MEDIUM               │
   │   scanner_probe ≥ 10 → LOW                  │
   │   auth_brute  ≥ 50   → MEDIUM               │
   │   sqli_error ≥ 1     → MEDIUM               │
   └────────┬───────────────────────────────────┘
            │
            ▼   severity != null
   ┌────────────────────────┐
   │ openOrExtendIncident() │  category-aware grouping:
   │                        │  roll in only if time window AND
   │                        │  ≥1 IOC category overlaps existing
   └────────┬───────────────┘
            │
            ▼
   ┌────────────────────────┐          ┌──────────────────┐
   │ planActions(autonomy,  │──────────▶│ runActions()     │
   │             severity)  │ ordered  │ alert / forensic │
   └────────────────────────┘ list     │ / scale-to-zero  │
            │                           │ / rollback       │
            │                           └──────────────────┘
            │
            ▼
   void this.runReport(...)   ← streaming AI analyst (§3)
```

**IOC library** (`apps/agent/src/detection/patterns.ts`): 20+ patterns across `rce_probe`, `scanner_probe`, `malware_deploy`, `secret_exposure`, `auth_brute_force`, `sqli_error`. Secret patterns carry a **Shannon-entropy context check** (`>= 4.0`) so obvious test placeholders don't trip EXPOSURE-severity responses.

**Category-aware grouping** (`apps/agent/src/incidents/grouping.ts`) is what makes a multi-phase attack produce **one incident row per phase** instead of a single mega-row: a detection only rolls into the open incident if the time window holds AND at least one IOC category overlaps. Scanner → brute force → RCE → malware become four distinct incidents, escalating properly; rapid-fire lines within a single phase still collapse cleanly.

---

## 3. AI analyst — streaming incident reports

Every opened incident triggers a **Vercel AI SDK `streamObject` call** against **`gemini-3.1-flash-lite-preview`** (`@ai-sdk/google`) with a Zod-validated `IncidentReportSchema`. The report is populated field-by-field as the model streams:

```
incident opened
    │
    ▼   publishEvent({type:"report_started", incidentId})   → Analyst panel flips to "analyzing…"
    │
    ▼
streamObject({ model, schema: IncidentReportSchema, system, prompt, temperature: 0.2 })
    │
    │   for await (partial of stream.partialObjectStream):
    │       publishEvent({type:"report_token", incidentId, partial})
    │       → Analyst panel renders sections as they appear:
    │         [Classification] → [Timeline] → [Remediation] → [Executive summary]
    │
    ▼   await stream.object   (validated IncidentReport)
    │
    ▼   db.update(incidents).set({ classification, timeline, remediation, executive_summary, reportStatus: 'ready' })
    │
    ▼   publishEvent({type:"report_ready", incidentId})
```

The report schema (`apps/agent/src/ai/schema.ts`) captures what a human analyst would write — attack classification with confidence, a minute-by-minute timeline pulled from the evidence lines, a three-bucket remediation plan (`immediate` / `short_term` / `preventive`), and optionally a **suggested new IOC pattern** the analyst thinks Shield should learn from this incident. The suggested IOC goes into `ioc_patterns` in pending state; an operator approves or dismisses it from the incident detail page, at which point Shield starts matching on it across all monitored services.

The dashboard's `AnalystPanel` subscribes to the same SSE bus as the incident table and the container-log terminal, so the operator watches **raw attack traffic stream on the left, the AI's analysis form on the right**, at the same moment. Field-by-field reveal is more cinematic than a raw token spray and makes the "what the agent thinks" layer legible.

Safety settings are set to `BLOCK_NONE` across the four Gemini categories — required, because the model refuses to complete the report otherwise when the evidence contains attack payloads like Log4Shell JNDI strings or shell-exec templates.

---

## 4. Reversible containment

Every containment action Shield takes is **reversible** and **audited**. The `audit_log` table has a `UNIQUE(incident_id, action_kind)` constraint so the same action never writes twice for one incident; the `actor_kind` column distinguishes agent-automated responses from operator-initiated ones.

Two ways containment fires:

### Automatic (autonomy-driven)

Each service has an **autonomy level** that gates what Shield is allowed to do on its behalf:

| Autonomy | Behavior on HIGH+ severity |
|---|---|
| `observe` | Alert + forensic capture only. Never touches infra. |
| `contain` | `scale_to_zero` + `rollback`. Rebuild gated behind approval. |
| `recover` | `contain` + automatic rebuild on CRITICAL. |
| `paranoid` | `recover` + `autoDeploy: false` until reviewed. |

The `planActions(autonomy, severity)` function (`apps/agent/src/response/executor.ts`) is a pure function that maps `(autonomy, severity)` → an ordered list of `ActionKind` strings; `runActions()` walks the list and hits the corresponding Locus endpoints. `rebuild` and `secret_rotation_marked` are always gated behind an `approvals` table row — never auto-executed.

### Manual (operator-initiated)

Every incident detail page has a **`Contain now`** split-button backed by `POST /api/incidents/:id/actions/:kind` where `kind ∈ {contain, scale_to_zero, rollback, restart}`. Each click opens a confirmation dialog showing impact + reversibility copy before firing. The primary button runs the full `scale_to_zero + rollback` combo; the chevron dropdown exposes the granular actions individually.

On success the incident status flips to `contained`, the audit table writes a `user`-actor row, and a `report_ready`-style SSE fires so other open dashboard tabs refresh in real time.

---

## 5. Data model (Postgres)

All schemas are defined with Drizzle ORM in `db/schema.ts` and applied via `db/migrations/`. Migrations run automatically on agent boot in production (`runMigrations()` in `apps/agent/src/db.ts`).

```
users/
  id uuid, email text unique, password_hash text, created_at

workspaces/                                   ← one per connected operator Locus workspace
  id uuid, user_id → users
  locus_workspace_id, locus_email
  api_key_encrypted, jwt_encrypted, jwt_expires_at
  needs_reauth, created_at

services/                                     ← Locus services being watched
  id uuid, workspace_id → workspaces
  locus_service_id unique, locus_project_id, locus_environment_id
  name, service_url
  autonomy enum('observe','contain','recover','paranoid')
  monitoring bool
  last_event_at timestamptz                  ← updated by orchestrator, throttled 1/10s
  created_at

ioc_patterns/                                 ← builtin + AI-suggested + user-custom
  id uuid, regex text
  category enum, base_severity enum
  source text ('builtin'|'ai_suggested'|'user_custom')
  approved_by, suggested_by_incident_id → incidents
  created_at

incidents/                                    ← one row per attack phase (category-aware)
  id uuid, service_id → services
  severity enum('INFO','LOW','MEDIUM','HIGH','CRITICAL','EXPOSURE')
  status enum('open','contained','recovered','resolved','dismissed')
  opened_at, closed_at
  matched_iocs jsonb                          ← [{id, count, category}]
  classification jsonb                         ← AI analyst output
  timeline jsonb                              ← AI analyst output
  remediation jsonb                           ← AI analyst output ({immediate,short_term,preventive})
  executive_summary text                       ← AI analyst output
  report_status text ('pending'|'ready'|'failed')
  is_demo bool

evidence/                                     ← log lines that triggered the incident
  id uuid, incident_id → incidents
  log_ts text, log_stream text, log_line text
  matched_ioc_id                              ← nullable (null for context lines)

audit_log/                                    ← every response action
  id uuid, incident_id, service_id
  action_kind enum
  actor_kind text ('agent'|'user'), actor_id
  payload jsonb, response jsonb
  status_code int, error_message text
  UNIQUE(incident_id, action_kind)            ← idempotency

approvals/                                    ← operator-gated actions (rebuild, secret_rotation)
  id, incident_id, kind, payload jsonb, status, created_at

sessions/                                     ← NextAuth v5 credentials sessions
```

**Demo-bootstrap shortcut:** on agent boot, `seedDemoUser()` + `seedDemoWorkspace()` (`apps/agent/src/jobs/`) idempotently create the public `demo@shieldwithlocus.local` account and — if `SHIELD_DEMO_CLAW_KEY` + `SHIELD_DEMO_SERVICE_IDS` env vars are set by the operator — connect it to the operator's Locus workspace with `monitoring=true` on the configured services. Visitors who click "Use demo account" get real live monitoring immediately, zero manual wiring.

---

## 6. Security

- **API keys encrypted at rest** — `workspaces.api_key_encrypted` and `workspaces.jwt_encrypted` use AES-256-GCM with a 32-byte hex `ENCRYPTION_KEY` from env. Per-workspace, format `iv:authTag:ciphertext`. See `packages/shared/src/encrypt.ts`.
- **Demo account locked** — the `/api/connect-locus` route returns `403` for `demo@shieldwithlocus.local` so the public demo session can't overwrite the seeded workspace for everyone else. The UI mirrors this with a disabled form and a lock icon.
- **Containment is always reversible** — scale-to-zero, rollback, and restart are all reversible infra actions. Rebuild, secret rotation, and teardown are **gated behind approval rows** and never fire automatically, even on Paranoid autonomy.
- **NextAuth v5 Edge split** — middleware runs in Edge Runtime and cannot import `pg` / `bcryptjs` / the DB schema. We split `src/lib/auth.config.ts` (Edge-safe, empty providers) from `src/lib/auth.ts` (full, with Credentials + DB). Middleware uses `NextAuth(authConfig)` only. `trustHost: true` is set so the dashboard works behind the Locus edge router — without it, every `/api/auth/session` throws `UntrustedHost`.
- **Safe dashboard proxy** — `/api/agent/[...path]` forwards to the agent, but only specific demo paths (`/api/demo/*`, `/api/stream`, `/api/logs/recent`, `/api/incidents*`) bypass auth so the public demo flow works while protected paths stay session-gated.
- **Audit idempotency** — `audit_log` has `UNIQUE(incident_id, action_kind)` with `ON CONFLICT DO NOTHING` inserts, so re-running a containment chain never doubles-up the record even if the underlying Locus API call is idempotent.
- **No AI attribution in commits** — every commit is authored by the engineer, not the model. The git log is a human record.

---

## 7. Tech stack

| Layer | Choice | Notes |
|---|---|---|
| Agent framework | **Hono** on Node 20 | Lightweight, fast SSE, native fetch |
| Dashboard framework | **Next.js 16** App Router + Turbopack | `params` / `cookies()` / `headers()` are async |
| UI | **shadcn/ui on Base UI** + Tailwind CSS 4 | No `asChild` — Base UI uses `render={}` |
| Typography | **Geist Sans + Geist Mono + Instrument Serif** | Serif reserved for display accents |
| Motion | **Framer Motion** | Ease-out cubic `[0.22, 1, 0.36, 1]`, max 400ms |
| Forms | **React Hook Form** + Zod | |
| Auth | **NextAuth v5** (Credentials provider) | Edge/full split for middleware |
| DB | **Postgres** (Locus addon, us-east-1) | `pg` + **Drizzle ORM** + migrations on boot |
| Detection engine | Hand-rolled **regex + ring-buffer + severity evaluator** | `apps/agent/src/detection/` |
| AI analyst | **`gemini-3.1-flash-lite-preview`** via **Vercel AI SDK `streamObject`** | Zod-validated structured output, streamed |
| Log transport | **Server-Sent Events** (Locus `/logs?follow=true` in, dashboard `/api/stream` out) | Reconnecting subscriber with exponential backoff |
| Infra | **BuildWithLocus** (4 services + 1 Postgres addon) | Dogfood — we monitor what we deploy on |
| Custom domain | **BYOD CNAME** via `POST /v1/domains` + Cloudflare DNS | Auto-ACM cert |

---

## 8. Local development

### Prerequisites

- Node 20+
- **Podman** (not Docker — the local DB helper uses `podman run`)
- A BuildWithLocus operator key (`claw_...`) from `https://beta.buildwithlocus.com` for the agent's Locus API calls
- A Google Generative AI API key for the Gemini analyst
- 32-byte hex `ENCRYPTION_KEY` — generate with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Setup

```bash
# 1. Install
npm install

# 2. Env — agent and dashboard each have their own .env
cp apps/agent/.env.example apps/agent/.env
cp apps/dashboard/.env.example apps/dashboard/.env.local
# Fill in: DATABASE_URL, ENCRYPTION_KEY, GOOGLE_GENERATIVE_AI_API_KEY,
# AUTH_SECRET (for NextAuth), AGENT_INTERNAL_URL (= http://localhost:4000 locally)

# 3. Local Postgres (Podman container on :5433)
npm run db:up
npm run db:migrate

# 4. Run — two terminals
node --env-file=apps/agent/.env --import tsx apps/agent/src/index.ts   # agent on :4000
cd apps/dashboard && npm run dev                                       # dashboard on :3000
```

Visit http://localhost:3000/login, click **"Use demo account"**. Fire an attack from the Command Center Simulate dropdown and watch the log stream, the AI analyst, and the incidents feed all animate at once.

### Key scripts

| Command | Purpose |
|---|---|
| `npm run db:up` | Start `shield_postgres` container on `:5433` via Podman |
| `npm run db:down` | Stop + remove the container |
| `npm run db:migrate` | Apply Drizzle migrations |
| `npm run db:generate` | Generate a new migration from schema changes |
| `npm run lint` | ESLint across the monorepo |
| `npm test` | Vitest across all workspaces (detection, grouping, AI retry, etc.) |
| `cd apps/dashboard && npm run build` | Next.js production build (respects `SKIP_ENV_VALIDATION=1`) |
| `cd apps/agent && npx tsc --noEmit` | Agent typecheck |

---

## 9. Deployment — on Locus itself

ShieldWithLocus deploys to **BuildWithLocus** via `git push`. The whole stack is four services in one Locus project (`shieldwithlocus`):

| Service | Role |
|---|---|
| `shield-agent` | Hono HTTP + SSE; hosts detection, Gemini analyst, Locus API calls |
| `shield-dashboard` | Next.js 16 standalone; the operator UI |
| `shield-demo-vulnerable` | A honeypot Next.js service that the demo attacker targets |
| `shield-demo-attacker` | A Node HTTP server with `/attack[?category=X]` endpoints that send real probe traffic to the honeypot |

All four share a single root `Dockerfile` with runtime dispatch via `$APP` (agent vs dashboard). The Locus Postgres addon is connected through the standard `${{shield-db.DATABASE_URL}}` template variable; sibling service URLs (`SHIELD_DEMO_VULNERABLE_URL`, etc.) are auto-injected by Locus at deploy time — we never hard-code them.

Deploy flow:

```bash
git remote add shield-locus https://x:$CLAW_KEY@beta-git.buildwithlocus.com/$WS/$PROJ.git
git push shield-locus main
# → Locus builds each service's image, rolls ECS tasks, runs health checks.
# Typical total: 3-7 min per service, four services in parallel.
```

### Deployment gotchas (hard-won)

- **`buildConfig.dockerfile` is silently ignored by Locus's buildspec** — `docker build .` runs at the service's `rootDir` with no `-f` flag, so only a file literally named `Dockerfile` at `rootDir` gets picked up.
- **Alpine + Next needs the optional native deps.** `npm ci --omit=optional --ignore-scripts` skips the musl-native builds of `lightningcss-linux-x64-musl`, `@tailwindcss/oxide-linux-x64-musl`, and the SWC binary — plain `npm ci` works.
- **Env vars aren't available at `docker build` time.** If `next build`'s page-data collection imports a module that eagerly validates env (`parseEnv({...})` at top level), it crashes. Our `packages/shared/src/env.ts` honors `SKIP_ENV_VALIDATION=1`, set on the `RUN npm run build` line.
- **NextAuth v5 needs `trustHost: true`** behind Locus's edge router, or every `/api/auth/session` call throws `UntrustedHost` because `X-Forwarded-Host` ≠ `AUTH_URL` origin.
- **ECS overrides `HOSTNAME` at runtime.** `ENV HOSTNAME=0.0.0.0` in the Dockerfile gets clobbered to the task's ENI DNS name (`ip-10-0-x-y.ec2.internal`), and Next 16 standalone's `server.js` honors `HOSTNAME` — so `wget http://localhost:8080/...` from the Dockerfile HEALTHCHECK fails and tasks flap every ~3 min. **Fix:** set `HOSTNAME=0.0.0.0` via Locus variables (`PATCH /v1/variables/service/:id`), which override ECS's injection.
- **Env-var changes require a deploy, not a restart.** `POST /v1/services/:id/restart` bounces containers with the existing env; `POST /v1/deployments` with no body fails Nixpacks fallback. The only reliable path is a fresh `git push`.
- **Platform quirk:** `GET /v1/services` (unscoped) returns 404, and `GET /v1/projects/:id?include=services` returns an empty `services: []` even when the project has services. `GET /v1/services/:id` works. We enumerate by explicit IDs via the `SHIELD_DEMO_SERVICE_IDS` env var.
- **Custom domain** — BYOD via `POST /v1/domains`. Two Cloudflare CNAMEs (ACM validation + routing), both DNS-only (grey cloud). Auto-ACM; attach once `cnameVerified && certificateValidated`.

All of these are documented inline at the top of `CLAUDE.md` and in relevant code comments.

---

## 10. What we built

A snapshot of what's wired up end-to-end in this submission:

- **Eight load-bearing BuildWithLocus endpoints** — SSE log stream, JWT exchange, service discovery, scale-to-zero, rollback, restart, autodeploy-disable, variable injection. Plus BYOD custom domain and the Postgres addon. None of them are decorative; each sits on the critical path for some user story.
- **A regex-first detection engine** with 6 IOC categories, 20+ patterns, Shannon-entropy context checks, and a severity evaluator that produces consistent LOW → EXPOSURE ratings from the raw log stream.
- **Category-aware incident grouping** that turns a multi-phase attack campaign into one-row-per-phase instead of a single escalating megarow, while still collapsing rapid-fire within-phase bursts correctly.
- **A streaming AI analyst** — Gemini 3.1 Flash Lite via Vercel AI SDK `streamObject`, Zod-validated structured output, with field-by-field progressive rendering on the dashboard so judges watch the analysis form in real time.
- **Reversible manual containment** — Contain Now split-button on every incident detail page, with confirmation dialog showing impact and reversibility copy before firing real Locus infra actions.
- **A live operator console** — hover-expand rail sidebar, compact command-center layout (KPI strip + filterable incidents table + dual terminal panels), global ⌘K command palette, helper icons explaining every piece of security terminology on hover.
- **Three-way real-time streams on one SSE bus** — raw log lines to the Container Logs panel, structured AI tokens to the Analyst panel, and incident/status events to the KPI strip and table. Single connection, many consumers.
- **Production-grade auth + recovery** — NextAuth v5 Credentials, email+password, plus a public demo account seeded at agent boot and locked server-side so it can't be overwritten.
- **Operational thoughtfulness** — idempotent bootstrap seeds, JWT refresh loop for 24h token rotation, throttled `last_event_at` updates (1 per service per 10s), reconnecting SSE subscriber with exponential backoff, audit log with uniqueness constraint for idempotency.

---

## 11. Known constraints

Limitations that come from the Locus integration surface and Shield's scope, specifically:

- **Shield reads logs.** If the attack is invisible to your logs, it's invisible to Shield. Silent exploits that suppress stderr, network-level attacks with no log signature, blind SQL injection with no errors, and container escapes below the log layer are all out of scope. We document this honestly rather than pretend otherwise.
- **No `GET /v1/services` list endpoint** — the platform only exposes per-ID fetches at `GET /v1/services/:id`. We enumerate monitored services through an explicit env var (`SHIELD_DEMO_SERVICE_IDS`) rather than discovery.
- **SSE follow streams don't emit historical lines** — `?follow=true` gives you the `connected` handshake + every new line from that point forward, nothing before. We mitigate with an in-memory 500-line ring buffer on the agent that the dashboard hydrates from on page load, so a reloaded tab doesn't start empty.
- **`/api/pay/send`-style webhook gap doesn't exist for us, but the flip side does** — Locus's per-deployment lifecycle webhooks fire reliably; our concern is the opposite direction (in-Locus SSE log streams), where the only delivery guarantee is "while connected." Our reconnect + per-service queue make that edge safe.
- **Single shared demo environment for all logins** — Shield currently operates against one seeded operator workspace monitoring `shield-demo-vulnerable`. Every authenticated account sees the same incidents, logs, and simulate actions — the dashboard queries and simulate routes don't scope by user yet. The data model already supports per-workspace isolation (each workspace row has its own encrypted Locus JWT, services, incidents, audit log), but the read paths haven't been flipped over. `/settings/connect-locus` is read-only for every account until that work lands. See the roadmap entry below.
- **Rebuild / secret rotation require operator approval** — we never auto-execute those, even on Paranoid autonomy. The `approvals/` table exists but doesn't yet have a dedicated UI surface; reviewing one means running a small SQL query today.
- **AI analyst rate limit** — 60 reports/hour sliding-window cap per agent process. When hit, the incident is still opened and detection keeps running — the analyst just emits a `report_rate_limited` status and the next window of capacity auto-resumes generation.

---

## 12. Where this could go

What we shipped is a single-operator runtime watchdog. Each direction below leans further into BuildWithLocus's existing primitives:

### Per-account workspace scoping (the big one)

Today every login sees the same shared `shield-demo-vulnerable` dataset. The next step — and the gate for the product being "real" instead of "demo" — is to scope `/api/incidents`, `/api/stream`, `/api/demo/*`, and the services list to the logged-in user's workspace. The data model is already shaped for this (`workspaces.id` on every incident and service row, per-user encrypted JWT), so the work is mostly frontend + Hono middleware that extracts the session's workspaceId and joins on it. Once that lands, `/settings/connect-locus` unlocks and any user can paste a real `claw_*` key to monitor their own services.

### Workspace-wide auto-attach

Today the operator explicitly lists monitored services via env vars. The next step after per-account scoping is **opt-in platform-side discovery**: a single Locus UI toggle per service ("Shield monitoring: on") that Shield polls (or subscribes to via a workspace-level webhook) and auto-attaches to. Detection becomes zero-config after the initial workspace connect — every new `git push` that creates a service is protected from the first log line.

### Cross-service correlation (attacker tracking)

Shield currently reasons about one service at a time. A common real-world attack pattern is lateral movement — an attacker who lands on service A pivots to service B. The primitives to correlate them across services (shared incident-ID, linked `matched_iocs`, a `related_incidents` join table) are already in the schema; the agent just doesn't yet compute the cross-service graph. The Gemini analyst would gain a `attacker_trail` section covering both services' evidence.

### Learned IOCs as a sharing graph

Each AI analyst run optionally emits a `suggested_ioc` — a new regex pattern and category the model thinks Shield should recognize going forward. Currently those live in one workspace's `ioc_patterns` table. The natural next step is a **federated IOC feed**: operators opt in to share approved IOCs across workspaces (anonymized — no service names, no evidence lines, just the regex + category + severity). Shield becomes a community-learning detector, not just a per-org one.

### Compliance reports (SOC2 / ISO27001)

Every incident + audit-log + response-action row is a compliance artifact. An agent that reads the incident history and the audit log can produce a **quarterly SOC2 report** on demand — "these are the N incidents, these are the response times, these are the actions taken, here's the exception list for anything that didn't meet the target." Not auditor-accepted on its own, but 80% of the manual work already done.

### Chaos-testing mode

The attacker + demo-vulnerable services already exist. Expose them as a **deliberate chaos-engineering capability** for operators: "fire a brute-force campaign against your own staging service and see how your alerting responds." Red-team-in-a-box. The `SimulateButton` in the command center is effectively this today; productizing it just means turning the demo services into an operator-deployable kit.

### Runbook execution

The AI analyst already produces remediation steps. Today those are text recommendations an operator reads. The obvious extension is **turning the `immediate` bucket into executable runbook steps** — the analyst emits a structured action plan (the same `ActionKind` enum `runActions` already knows), the operator approves the whole plan with one click, Shield fires it step-by-step with audit trail. Human-in-the-loop playbook automation, no separate SOAR product needed.

### Multi-cloud / BYOL

Locus Build is the host today, but Shield's detection engine is host-agnostic — it just wants a log stream. An adapter layer (`LogSource` interface with one implementation per platform) lets operators point Shield at CloudWatch, GCP Cloud Logging, fly.io's machine-logs, Vercel's log drains, etc. Same detection engine, same AI analyst, same UI — different log ingest.

---

## 13. Monetization strategy

Runtime security is a mature budget line with clear precedents (Datadog Security, Wiz, Panther, CrowdStrike Falcon, Sysdig) — the question isn't *if* operators pay, it's *what Shield's positioning is inside that budget*. Our answer: **platform-native, minute-one detection, on the infra layer the operator already uses**. Four revenue streams, layered:

1. **Free tier — unlimited personal & hobby** — any BuildWithLocus workspace can connect Shield to up to 3 services at no charge. Zero-friction onramp; this is the growth loop.

2. **Team tier** — per-workspace, mid-three-figure MRR. Unlimited monitored services, unlimited incidents, AI analyst quota sized for the team. Includes the IOC-sharing feed (§12), SSO, audit-log export, per-service autonomy policy UI. This is where most SMBs land.

3. **Enterprise tier** — annual, five-to-low-six figures. Everything in Team, plus: SOC2/ISO27001 compliance-report generation, dedicated customer success, custom IOC pattern onboarding, SLA on the AI analyst, private VPC deployment option, audit-log pipeline into the customer's SIEM (Splunk / Elastic / Snowflake), SCIM + RBAC. Competes on *"deployed on your existing infra, one-click setup"* against Wiz's months-long agent rollouts.

4. **Managed IOC feed** — per-subscriber. Some orgs want the federated IOC graph without contributing their own. Offer read-only subscription to the community feed (curated, rate-limited) as a standalone product, priced per protected service. Lands in security-team budgets that wouldn't otherwise buy Shield.

**Why this composition works:**

- **The free tier is the GTM channel.** Locus operators already have a Locus account, already push to Locus, already have services Shield can subscribe to. Activation cost is one env var. Every workspace that deploys on Locus is a zero-CAC target.
- **Team-tier unit economics are clean** — marginal cost per monitored service is small (one SSE subscription, Postgres writes, Gemini calls — Flash Lite keeps inference cheap). Gross margin sits where SaaS security tooling typically does (80%+).
- **Enterprise monetizes the paperwork** — compliance reports, SIEM integration, SLA, SSO. Comparable tools (Datadog Security at seat+usage, Wiz with six-figure enterprise floors, Panther's custom pricing) already price these customers; Shield competes on "runs inside the same platform your services live on" — no agent to install, no cross-cloud log shipping to configure.
- **Community IOC feed is a side product, not the core** — but it's differentiated. The network effect (more workspaces contributing → better feed → more subscribers) is a moat that pure-SaaS security vendors don't have.

A reasonable steady-state mix: **~50% Enterprise, ~35% Team, ~10% Managed IOC feed, ~5% add-ons (extra IOC quota, dedicated support)**. Free tier drives the top of funnel; Enterprise + Team keep unit economics working; the IOC feed compounds the brand.

---

## Team

**@Athena19** — Paygentic Hackathon 2026 · Build track.

