# PulseAI — Techmanion assessment

Working name: **provisional**. Current state: foundations/container setup and Phase3 database integration implemented. Reviewed schema/migration applied to development Neon; runtime Prisma readiness verified. Phase4 monitoring engine is implemented and verified; Phase5 history/statistics APIs, protected external trigger and Socket.IO are verified. Dashboard and AI follow in their phases. No live deployment or hosted CI exists.

The monitoring engine sends random JSON to `https://httpbin.org/anything` every five minutes, persists HTTP results. Later phases add historical and live dashboard views. Selected optional assessment enhancement: **Option B — LLM-Powered Insights**, covering grounded monitoring chat, incident reporting, payload analysis, and cost controls.

## Stack and architecture

Selected stack: Express + strict TypeScript + Prisma + Neon PostgreSQL; React + Vite + Tailwind + TanStack Query + Recharts; Socket.IO; official Groq SDK. A modular monolith serves the compiled frontend in production. Feature dependencies arrive in their phases; see [stack and versions](docs/STACK.md), [architecture](docs/ARCHITECTURE.md), [API/status](docs/API.md).

## Local setup and environment

**Container-first workflow:** start Docker Desktop and run `docker compose up --build` from the repository root. Open `http://127.0.0.1:5173`. Run checks with `docker compose --profile tools run --rm --build check`. Actual development/production containers and isolated test PostgreSQL are verified. [Container guide](docs/DEPLOYMENT.md). Native commands below are fallback.

Use Node22.14.0 and npm11. From the repository root in PowerShell:

```powershell
npm.cmd ci
npm.cmd run db:generate --workspace @pulseai/api
npm.cmd run dev
```

Open `http://127.0.0.1:5173`. API health: `http://127.0.0.1:3000/api/health`. The page checks the real service connection; it does not claim database/AI readiness or display invented monitoring records. Ctrl+C stops both processes.

Follow [SETUP](docs/SETUP.md) for accounts and numbered environment sections. API loads root `.env` and validates it with Zod; Vite does not load backend secrets. `.env.example` has no credentials; `.env` is ignored. The development shell needs no credentials. Production requires DATABASE_URL; external scheduler mode requires a >=32-character secret. No migrations run on startup.

## Database and Docker

Neon is the selected development database. Production will be separate; integration tests use isolated Docker PostgreSQL. [Database design](docs/DATABASE.md), [Docker/deployment plan](docs/DEPLOYMENT.md). Docker runtime and disposable PostgreSQL verified; Prisma/Neon integration is verified (Phase3).

## Testing and CI

```powershell
npm.cmd run check
```

Runs lint, formatting, strict types, Vitest coverage and production builds. Individual commands: `npm.cmd test`, `npm.cmd run test:coverage`, `npm.cmd run build`. `npm.cmd start` runs compiled API; NODE_ENV=production also serves built frontend. Local startup/proxy/static delivery were exercised. Actual results: [PROGRESS](docs/PROGRESS.md).

Monitoring verification passes69 unit/UI and24 isolated DB integration tests, with100% coverage in the monitoring unit modules and repository integration suite. Automated tests mock external calls; a separate real HTTP200 result was persisted to development Neon. AI is not implemented. [Testing strategy](docs/TESTING.md). Verified setup/container milestone published to [Pulse-AI](https://github.com/ali-bakht-jafry/Pulse-AI) on main; GitHub Actions remains Phase11. Neon pooled/direct connectivity verified; schema/migrations and monitoring collection are verified.

## AI usage and cost

Planned AI phases enforce one persistent global quota of20 LLM calls per hour. Free-tier usage must not be displayed as paid charges. [AI design](docs/AI.md), [cost analysis and limits](docs/AI_COST.md).

## Deployment and limitations

Proposed: Render Free + Neon Free + Groq Free + cron-job.org. Live URL: **not deployed**. Cold starts, scheduler timeouts, account eligibility, and Neon compute limits are unresolved constraints. Continuous five-minute production monitoring is not verified. See [deployment](docs/DEPLOYMENT.md).

## Project documentation

[Requirements](docs/REQUIREMENTS.md), [phases](docs/PHASES.md), [progress](docs/PROGRESS.md), [decisions](docs/DECISIONS.md), [design](docs/DESIGN.md), [UI/UX](docs/UI_UX.md), [security](docs/SECURITY.md), [rules](docs/RULES.md), [changelog](docs/CHANGELOG.md), [submission checklist](docs/SUBMISSION.md).

## Assumptions and future improvements

Assumptions awaiting approval include UTC storage, a bounded history window for incidents, stable pagination ordering, and no dashboard login for reviewers. Future improvements will be recorded only when they follow from implementation findings; no unrelated features are committed. Original assessment: [PDF](Full%20Stack%20Engineer%20Take%20Home%20Test.pdf). Project constraints: [master prompt](Master_prompt.txt).
