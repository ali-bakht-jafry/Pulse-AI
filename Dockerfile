# syntax=docker/dockerfile:1
ARG NODE_IMAGE=node:22-bookworm-slim@sha256:bb1bfa8eeb0ecbb463fc52f1b689d147b73f53cc57ab6cf0d22eb27504e27070
FROM ${NODE_IMAGE} AS base
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates openssl \
    && rm -rf /var/lib/apt/lists/* \
    && npm install --global npm@11.2.0
WORKDIR /workspace
RUN chown node:node /workspace
USER node

FROM base AS dependencies
COPY --chown=node:node package.json package-lock.json .npmrc ./
COPY --chown=node:node apps/api/package.json ./apps/api/package.json
COPY --chown=node:node apps/web/package.json ./apps/web/package.json
RUN --mount=type=cache,id=pulseai-npm,target=/home/node/.npm,uid=1000,gid=1000,sharing=locked npm ci --no-audit

FROM dependencies AS development
COPY --chown=node:node . .
RUN npm run db:generate --workspace @pulseai/api
EXPOSE 3000 5173
CMD ["npm", "run", "dev"]

FROM development AS build
RUN npm run build

FROM base AS production-dependencies
COPY --chown=node:node package.json package-lock.json .npmrc ./
COPY --chown=node:node apps/api/package.json ./apps/api/package.json
COPY --chown=node:node apps/web/package.json ./apps/web/package.json
RUN --mount=type=cache,id=pulseai-npm,target=/home/node/.npm,uid=1000,gid=1000,sharing=locked npm ci --omit=dev --omit=optional --omit=peer --workspace @pulseai/api --include-workspace-root=false --no-audit

FROM ${NODE_IMAGE} AS runtime-base
USER root
RUN apt-get update \
    && apt-get upgrade -y \
    && apt-get install -y --no-install-recommends ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
    && rm -f /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /usr/local/bin/yarn /usr/local/bin/yarnpkg /usr/local/bin/pnpm /usr/local/bin/pnpx
WORKDIR /workspace
USER node

FROM runtime-base AS production
ENV NODE_ENV=production
COPY --from=production-dependencies --chown=node:node /workspace/node_modules ./node_modules
COPY --chown=node:node package.json ./package.json
COPY --chown=node:node apps/api/package.json ./apps/api/package.json
COPY --from=build --chown=node:node /workspace/apps/api/dist ./apps/api/dist
COPY --from=build --chown=node:node /workspace/apps/web/dist ./apps/web/dist
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD node --input-type=module -e "try{const r=await fetch('http://127.0.0.1:'+process.env.PORT+'/api/health',{signal:AbortSignal.timeout(3000)});if(!r.ok)process.exit(1)}catch{process.exit(1)}"
ENV PORT=3000
CMD ["node", "apps/api/dist/main.js"]
