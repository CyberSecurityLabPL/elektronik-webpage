# syntax=docker/dockerfile:1.7

FROM oven/bun:1 AS base

WORKDIR /app
ENV BUN_TELEMETRY_DISABLED=1
ENV NODE_ENV=production
ENV HOSTNAME=0.0.0.0
ENV PORT=3002

FROM base AS deps
COPY bun.lock package.json ./
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile

FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ARG PANEL_BASE_PATH=/panel
ENV PANEL_BASE_PATH=${PANEL_BASE_PATH}
RUN --mount=type=cache,target=/app/.next/cache \
    bun run build

FROM oven/bun:1-slim AS runner
WORKDIR /app
ENV BUN_TELEMETRY_DISABLED=1
ENV NODE_ENV=production
ENV HOSTNAME=0.0.0.0
ENV PORT=3002
ENV TZ=Europe/Warsaw

RUN groupadd --system --gid 1001 nodejs \
    && useradd --system --uid 1001 -g nodejs nextjs \
    && mkdir -p /app/data \
    && chown nextjs:nodejs /app/data

COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public

USER nextjs

EXPOSE 3002

CMD ["bun", "server.js"]
