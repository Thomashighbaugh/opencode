# syntax=docker/dockerfile:1

# Multi-stage build: install deps, build, ship a small runtime image.
# Adjust NODE_VERSION and the build/run commands to match your project.

ARG NODE_VERSION=22-alpine
FROM node:${NODE_VERSION} AS base
WORKDIR /app
ENV NODE_ENV=production

# --- deps: install production dependencies only ---
FROM base AS deps
COPY package.json package-lock.json* pnpm-lock.yaml* yarn.lock* bun.lock* ./
RUN \
  if [ -f pnpm-lock.yaml ]; then corepack enable pnpm && pnpm i --frozen-lockfile --prod; \
  elif [ -f yarn.lock ]; then corepack enable yarn && yarn install --frozen-lockfile --production; \
  elif [ -f bun.lock ]; then echo "bun lockfile present but bun not installed in node image; use oven/bun base or install bun"; exit 1; \
  elif [ -f package-lock.json ]; then npm ci --omit=dev; \
  else npm install --omit=dev; fi

# --- build: install all deps and build ---
FROM base AS build
COPY package.json package-lock.json* pnpm-lock.yaml* yarn.lock* bun.lock* ./
RUN \
  if [ -f pnpm-lock.yaml ]; then corepack enable pnpm && pnpm i --frozen-lockfile; \
  elif [ -f yarn.lock ]; then corepack enable yarn && yarn install --frozen-lockfile; \
  elif [ -f package-lock.json ]; then npm ci; \
  else npm install; fi
COPY . .
RUN npm run build --if-present

# --- runtime: minimal image, non-root user ---
FROM base AS runtime
RUN addgroup -g 1001 -S appgroup && adduser -S appuser -u 1001 -G appgroup
COPY --from=deps --chown=appuser:appgroup /app/node_modules ./node_modules
COPY --from=build --chown=appuser:appgroup /app/dist ./dist
COPY --chown=appuser:appgroup package.json ./

USER appuser
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/health || exit 1

CMD ["node", "dist/index.js"]
