# Combined image for shield-agent + shield-dashboard.
# Locus's buildspec calls `docker build .` (no -f flag) at the service's rootDir,
# so the Dockerfile must live at repo root. Both services share this image and
# dispatch at runtime via the APP env var.

FROM node:20-alpine AS builder
WORKDIR /repo

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages packages
COPY db db
COPY apps/agent apps/agent
COPY apps/dashboard apps/dashboard

ENV NEXT_TELEMETRY_DISABLED=1
# Full install (no --omit=optional, no --ignore-scripts): tailwind v4 /
# lightningcss / @next/swc need their musl-native optional deps on Alpine.
RUN npm ci

# Only the dashboard needs a build step; the agent runs via tsx at startup.
# SKIP_ENV_VALIDATION=1 short-circuits parseEnv() so next build's page-data
# collection doesn't crash on missing runtime env. Locus injects the real
# vars at container startup, where parseEnv runs normally.
RUN SKIP_ENV_VALIDATION=1 npm run build --workspace @shield/dashboard

# ---------- Runtime ----------
FROM node:20-alpine AS runtime
WORKDIR /repo

# wget is used by the Docker HEALTHCHECK below; Alpine's minimal image lacks it.
RUN apk add --no-cache wget

ENV NODE_ENV=production
ENV PORT=8080
ENV AGENT_PORT=8080
ENV HOSTNAME=0.0.0.0
ENV NEXT_TELEMETRY_DISABLED=1
EXPOSE 8080

# Container-level health check. start-period=60s gives Next standalone a cold-
# start grace window (framework init on first request is slow; ALB's tighter
# probe was replacing tasks before Next could answer). If Locus/ECS honors
# Dockerfile HEALTHCHECK in its task definition, this bypasses the ALB-probe
# path entirely. Tries /api/health (dashboard) then /health (agent) so the
# same Dockerfile works for both app-dispatch targets.
# Interval=60s (was 10s) keeps the probe line-noise off Shield's demo terminal
# without risking task health — the mature containers don't need subsecond
# liveness detection for a demo stack.
HEALTHCHECK --interval=60s --timeout=3s --start-period=60s --retries=3 \
  CMD wget -q -O- http://localhost:8080/api/health || wget -q -O- http://localhost:8080/health || exit 1

# Full installed workspace (agent uses tsx at runtime).
COPY --from=builder /repo/node_modules ./node_modules
COPY --from=builder /repo/packages ./packages
COPY --from=builder /repo/db ./db
COPY --from=builder /repo/apps/agent ./apps/agent
COPY --from=builder /repo/package.json ./package.json
COPY --from=builder /repo/tsconfig.base.json ./tsconfig.base.json

# Dashboard standalone bundle (self-contained node server).
# outputFileTracingRoot=repo root, so server.js lives at
# .next/standalone/apps/dashboard/server.js relative to the standalone root.
COPY --from=builder /repo/apps/dashboard/.next/standalone/ ./dashboard-dist/
COPY --from=builder /repo/apps/dashboard/.next/static ./dashboard-dist/apps/dashboard/.next/static
COPY --from=builder /repo/apps/dashboard/public ./dashboard-dist/apps/dashboard/public

# APP=dashboard starts Next standalone; anything else starts the agent.
CMD ["sh", "-c", "if [ \"$APP\" = \"dashboard\" ]; then exec node dashboard-dist/apps/dashboard/server.js; else exec npx tsx apps/agent/src/index.ts; fi"]
