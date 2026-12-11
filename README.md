# PulseAI â€” Techmanion assessment

Working name: **provisional**. Phases0-12 are implemented and verified: persistent monitoring, professional dashboard, grounded streaming assistant, incidents, payload insights, durable AI budget, hosted CI and hardened production containers. Live Groq structured output, assistant streaming and payload summaries pass. The application is deployed on Render; final verification and operational qualifications are in [FINAL_REPORT](docs/FINAL_REPORT.md).

The monitoring engine sends random JSON to `https://httpbin.org/anything` every five minutes and persists real HTTP results. The dashboard provides metrics, latency trends, history and JSON inspection. Selected optional assessment enhancement: **Option B â€” LLM-Powered Insights**, covering grounded monitoring chat, incident reporting, payload analysis, and cost controls.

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

Open `http://127.0.0.1:5173`. API health: `http://127.0.0.1:3000/api/health`. The dashboard displays actual persisted metrics/history, labels live-channel status, and offers loading/empty/error/retry states. No runtime records are fabricated. Ctrl+C stops both processes.

Follow [SETUP](docs/SETUP.md) for accounts and numbered environment sections. API loads root `.env` and validates it with Zod; Vite does not load backend secrets. `.env.example` has no credentials; `.env` is ignored. The connected dashboard uses the existing development DATABASE_URL. Groq is optional for deterministic measured-data fallbacks; set GROQ_API_KEY under STEP3 for AI explanations. Production requires DATABASE_URL; external scheduler mode requires a >=32-character secret. No migrations run on startup.

## Database and Docker

Neon is the selected development database. Production database separation must be confirmed in provider settings; integration tests use isolated Docker PostgreSQL. [Database design](docs/DATABASE.md), [Docker/deployment plan](docs/DEPLOYMENT.md). Docker runtime and disposable PostgreSQL verified; Prisma/Neon integration is verified (Phase3).

## Testing and CI

```powershell
npm.cmd run check
```

Runs lint, formatting, strict types, Vitest coverage and production builds. Individual commands: `npm.cmd test`, `npm.cmd run test:coverage`, `npm.cmd run build`. `npm.cmd start` runs compiled API; NODE_ENV=production also serves built frontend. Local startup/proxy/static delivery were exercised. Actual results: [PROGRESS](docs/PROGRESS.md).

Verification: **155 unit/UI tests and46 isolated PostgreSQL integration tests passed**, plus Linux lint/format/types/build and audit0 findings. Core monitoring coverage remains100%; overall coverage is recorded separately in [TESTING](docs/TESTING.md). Browser checks passed against both development and compiled production containers at five viewport sizes, including inspector/keyboard, filters, offline recovery and axe accessibility. Run `npm.cmd exec -- playwright install chromium`, then `npm.cmd run test:browser` against the running local app. Screenshots/reports stay in ignored `artifacts/`.

Dashboard design applies the requested [UI UX Pro Max skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill); [UI decisions](docs/UI_UX.md). Verified milestones are published to [Pulse-AI](https://github.com/ali-bakht-jafry/Pulse-AI) on main. Hosted Actions is implemented and passing; [Phase12 hardening evidence](docs/PHASE_12_REPORT.md) records runtime/advisory review.

## AI usage and cost

All AI features enforce one persistent global quota of20 LLM calls per hour. Free-tier usage must not be displayed as paid charges. [AI design](docs/AI.md), [cost analysis and limits](docs/AI_COST.md).

Local production rehearsal: use [compose.production.yaml](compose.production.yaml) and the process-only secret instructions in [SETUP](docs/SETUP.md). It runs the compiled image with read-only/non-root restrictions on loopback3300. Production contains no package manager or migration CLI; tooling remains in the development image.

## Deployment and limitations

Live application: **https://pulse-ai-1-ikvd.onrender.com/**. Render + Neon + Groq + cron-job.org; public HTTP/readiness/history and successful cron transport verified on 2026-12-11. Free-tier cold starts/timeouts and capacity limits prevent a continuous-uptime guarantee. Production database separation and credential rotation remain unverified account-side checks. See [final report/runbook](docs/FINAL_REPORT.md) and [deployment](docs/DEPLOYMENT.md).

## Project documentation

[Requirements](docs/REQUIREMENTS.md), [phases](docs/PHASES.md), [progress](docs/PROGRESS.md), [decisions](docs/DECISIONS.md), [design](docs/DESIGN.md), [UI/UX](docs/UI_UX.md), [security](docs/SECURITY.md), [rules](docs/RULES.md), [changelog](docs/CHANGELOG.md), [submission checklist](docs/SUBMISSION.md).

## Assumptions and future improvements

Implemented decisions include UTC storage, a bounded incident history window, stable pagination ordering and public assessment access without login. Future improvements include verified production database isolation, measured free-tier capacity and stronger deployment observability; uninterrupted monitoring requires hosting capacity that supports it. Original assessment: [PDF](Full%20Stack%20Engineer%20Take%20Home%20Test.pdf). Project constraints: [master prompt](Master_prompt.txt).
