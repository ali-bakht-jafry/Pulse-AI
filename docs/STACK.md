# Selected stack

Runtime update2026-12-11: Docker28.4.0 Linux verified; actual container Node22.24.0/npm11.2.0 passed install/checks/builds and dev/production startup. Host baseline22.14.0 unchanged. PostgreSQL17 test service verified independently; Prisma/Neon integration remains Phase3. Initial inspection notes below are historical; no current Docker-engine blocker.

Selection approved through master prompt and delegated design/setup authority. Phase2 foundation dependencies installed with exact pins and root lockfile; feature dependencies (Prisma, Axios/cron, Socket.IO, Recharts, Groq/node-cache) arrive in their implementation phases. No major technology replaced.

| Area               | Technologies                                    | Purpose/reason                                                                      |
| ------------------ | ----------------------------------------------- | ----------------------------------------------------------------------------------- |
| Runtime/API        | Node, Express, strict TypeScript                | Matches assessment preference; typed, small HTTP service.                           |
| Persistence        | Prisma, PostgreSQL, Neon, JSONB                 | Typed operations, migrations, relational integrity, flexible response bodies.       |
| Monitoring         | Axios, node-cron                                | Bounded HTTP requests and local five-minute schedule.                               |
| Realtime           | Socket.IO                                       | Reconnection and shared Node HTTP server.                                           |
| Validation/logging | Zod, Pino                                       | Validated boundaries and structured redacted logs.                                  |
| UI                 | React, TypeScript, Vite, Tailwind               | Selected component architecture and build/styling tools.                            |
| Charts/state       | Recharts, TanStack Query, Hooks                 | Latency charts, server cache/refetch, local UI state.                               |
| AI                 | Groq official JavaScript SDK, node-cache        | Provider integration and bounded process cache.                                     |
| Testing            | Vitest, Supertest, React Testing Library        | Business logic, HTTP integration, component behavior.                               |
| Quality            | ESLint, Prettier                                | Consistent code and formatting.                                                     |
| Delivery           | Git/GitHub, Actions, Docker/Compose             | Versioning, CI, reproducible container packaging.                                   |
| Hosting proposal   | Render Free, Neon Free, Groq Free, cron-job.org | Small service footprint; subject to eligibility, capacity, and policy verification. |

Alternatives: assessment permits Python, Vue/Angular, and other databases. User selected the stack above, so replacing them requires approval. LangChain, LangGraph, Redis, and vector databases excluded. Nginx requires deployment justification; none currently exists.

## Implemented Phase5/6 dependencies

Exact pins: Socket.IO/server and client4.8.4, Recharts3.11.3, Lucide React1.90.0; browser-only development tooling Playwright1.66.0 and axe-core/playwright4.14.1. Transitive ws override8.23.2 addresses the reviewed advisory without a major downgrade. Actual Linux install/type/build/unit/integration/audit and Windows Chromium checks passed. System fonts and code-native SVG avoid external runtime asset requests. Original compatibility inspection below is historical.

## Inspected compatibility — 2026-12-10

Windows tools: Node 22.14.0, npm 11.2.0, Git 2.54.0.windows.1, Docker 28.4.0, Compose v2.39.4-desktop.1, Python 3.13.2. Docker engine unavailable; psql and gh not found. Neither CLI is mandatory; Docker engine is needed for integration tests.

Read-only npm metadata returned Vite 8.4.2 (`^20.19.0 || >=22.12.0`), Vitest 5.1.2 (`^22.12.0 || ^24.0.0 || >=26.0.0`), Prisma 8.0.0-rc.42 (`^22.18.0 || ^24.11.0 || >=26.0.0`), Groq SDK 1.6.0. These are observations, not approved pins. Node meets observed Vite/Vitest engines; it does not meet that Prisma release candidate's engine. Prefer a compatible stable release or approve a runtime update; never install the returned prerelease blindly.

Verify stable Prisma CLI/client pairing, adapter/driver requirements, ESM setup, TypeScript minimum, migrations/config handling, Tailwind/Vite integration, React peer versions, ESLint config, Socket.IO client/server pairing, and Linux container dependencies before initialization. Lock selected versions in the package lock. Do not change system Node globally during Phase 0.

## Phase 1/2 selected compatibility

Keep Node22.14.0/npm11.2.0. Pin TypeScript5.9.3 (typescript-eslint8.75.0 supports TypeScript<6.1; latest7 is incompatible), jsdom26.1.0 (latest31 requires newer Node), Prisma7.10.1 family for Phase3 (latest8 RC excluded). Prisma7 uses ESM, adapter-pg/pg runtime and separate config direct migration URL; actual client/config/schema integration pending Phase3. [Prisma7 guide](https://www.prisma.io/docs/guides/upgrade-prisma-orm/v7).

Installed foundation: Express5.3.0, Zod4.6.7, Pino10.4.0/pino-http11, dotenv18.0.10, Helmet9, express-rate-limit8.7.6; React/ReactDOM19.3.1, Vite8.4.2/plugin-react6.3.1, Tailwind4.3.5 with official Vite plugin, TanStack Query5.108.7; Vitest/coverage5.1.2, ESLint10.16.0, Prettier3.10.2, React Testing Library16.3.3. Exact full versions in workspace/root manifests and package-lock. [Tailwind Vite installation](https://tailwindcss.com/docs/installation/using-vite).

Runtime/peer checks passed during install, lint, types, tests and builds; npm audit reported0 vulnerabilities at verification. This is not a security guarantee or a reason to skip future advisory checks. No global runtime changed. Do not install unneeded feature dependencies before their phase merely to populate the selected-stack list.

Official references checked during inspection: [Vite](https://vite.dev/guide/), [Prisma system requirements](https://docs.prisma.io/docs/orm/reference/system-requirements), [Prisma 8 supported versions](https://www.prisma.io/docs/orm/supported-versions). Cloud limits and risks are maintained in [DEPLOYMENT](DEPLOYMENT.md); AI capabilities/limits in [AI](AI.md) and [AI_COST](AI_COST.md). Recheck all changing provider facts before implementation/deployment.
