# Setup and external requirements

## Phase12 production rehearsal

Groq credentials are now supplied and verified with a controlled structured response and a live assistant SSE answer. Keep the key only under STEP3 in ignored.env; never put it in VITE variables or image build arguments. Development API was recreated to load it.

`compose.production.yaml` runs the compiled app locally against the configured development database in external scheduler mode. It binds127.0.0.1:3300, requires an ephemeral process-only rehearsal secret, and applies a read-only root, no capabilities, no privilege escalation, limited temporary space,128 processes,512MiB RAM and1 CPU. Do not run it simultaneously with CI's app on3300. It does not migrate or reset data and is not a cloud deployment.

```powershell
$env:PULSEAI_REHEARSAL_SECRET = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
docker compose -f compose.production.yaml up -d --build --wait app
node scripts/verify-container.mjs pulseai-production-app-1
docker compose -f compose.production.yaml down
Remove-Item Env:PULSEAI_REHEARSAL_SECRET
```

The default Node22 base is pinned by multi-platform digest. Production removes npm/npx/Corepack; migrations/checks remain in the development/database-tools image. Use the existing database-tools command for explicit migrations. To refresh the base, inspect the maintained Node22 bookworm-slim digest, review advisories, update the pin, rebuild and rerun CI/runtime checks. Pinning is not automatic security updating. Debian packages installed during the build still come from the current official repositories.

## Current dashboard workflow — Phases5/6 complete

Existing Neon credentials and Docker are sufficient. Run `docker compose up -d --build --wait api web`, then open http://127.0.0.1:5173. The dashboard displays persisted metrics/history, chart, filters/sort/page and request/response details. Socket status describes the live channel; dependency failures have separate retry states. No new credential or cloud deployment is required. Preserve blank Groq STEP3 fields until Phase7 is authorized.

Linux checks: `docker compose --profile tools run --rm --build check`; isolated DB checks: `docker compose --profile test run --rm --build integration`. For browser verification after host `npm.cmd ci`, install Chromium with `npm.cmd exec -- playwright install chromium` and run `npm.cmd run test:browser`; browser drives the container app. Optional `UI_BASE_URL` accepts local smoke ports only. Ignored `artifacts/` holds screenshots, browser JSON and copied coverage reports. Earlier shell/database setup text below is retained for fresh setups/history.

## Phase4 collection commands

With the existing development Neon credentials and Docker running, `docker compose up -d --build --wait api web` enables internal collection at UTC five-minute boundaries. No immediate startup request occurs. Phase6 now supplies the actual-data dashboard. No Groq key is needed for database/monitoring work.

For a controlled single attempt: `docker compose --profile database run --rm --build database-tools npm run monitor:once --workspace @pulseai/api`. It uses the same durable claims as the scheduler; busy/duplicate/uncertain outcomes issue no HTTP request. Completed means a real attempt was stored, including upstream failure; inspect stored status/error for target success. Missed slots are never backfilled. Do not use this command to generate fake data.

External mode creates no internal timer and requires a >=32-character SCHEDULER_SECRET. Phase5 implements its authenticated HTTP trigger; there is no public manual trigger. Keep internal mode locally. Migrations remain explicit and never run automatically at API startup.

Phase3 commands (Docker-first, repository root):

```powershell
docker compose --profile test run --rm --build integration
docker compose --profile database run --rm --build database-tools npm run db:status --workspace @pulseai/api
docker compose --profile database run --rm --build database-tools npm run db:migrate --workspace @pulseai/api
```

Migration command is explicit and authorized for reviewed additive development migrations only; never reset an existing DB. Current initial migration is already applied to Neon. Test profile provides its own disposable URL, so STEP2 needs no user credential. Generated client is built in Linux; rebuild image after schema/dependency changes. For host-only fallback install matching deps and run API db:generate before type/build. Runtime health: `/api/health`; actual DB readiness: `/api/ready`. Use Compose env_file parsing; raw Docker --env-file retains quote characters in dotenv-formatted URI values.

Status2026-12-11: STEP1 pooled/direct Neon development URLs configured and authenticated connectivity verified; API environment refreshed. GitHub target is [Pulse-AI](https://github.com/ali-bakht-jafry/Pulse-AI). Do not paste the same credentials again. Prisma schema/migrations and monitoring are now verified; Groq key remains unnecessary untilPhase7. Instructions below remain for fresh setups.

GitHub publication confirmed: initial setup/container commit c8001ac pushed to main and upstream configured. Repository/credentials setup is complete for the current development step; no GitHub token belongs in application `.env`.

Current stage: Phases3/4 database and monitoring verified. Existing development DB credentials are configured in ignored `.env`; Groq and future external scheduler fields remain blank. `.env` has numbered labels; `.env.example` is a public placeholder template. The API loads the root file without overriding supplied process variables and validates it with Zod. Vite does not load that file. Never paste credentials into tracked Markdown, chat reports, source code, or example files.

## Local tools

Inspected versions and compatibility are in [STACK](STACK.md). Node/npm/Git and Docker CLI/Compose installed. Docker Desktop is running and verified; start it before development or integration tests on a fresh session. `psql`/`gh` are optional and absent. Do not install/update global tools during Phase 0.

Read-only checks (PowerShell):

```powershell
node --version
npm.cmd --version
git --version
docker --version
docker compose version
docker info
```

## Local commands (PowerShell, repository root)

Container-first is the current workflow (DEC-010). Keep Docker Desktop running; use [container commands](DEPLOYMENT.md). Host commands below remain troubleshooting fallback. Actual development/production container runtime and isolated PostgreSQL checks passed on2026-12-11.

```powershell
docker compose up --build
docker compose --profile tools run --rm --build check
```

First command starts API/web with hot-reloading source mounts; second verifies an image build without host node_modules or backend secrets. API reads runtime env_file, web never receives it. Start test PostgreSQL only with its test profile. No GitHub token goes in application `.env`. Once connected, provide the intended GitHub repository URL; standing authorization covers verified phase/major-step commits and pushes.

```powershell
npm.cmd ci
npm.cmd run dev
```

Open `http://127.0.0.1:5173`. Vite proxies API calls to port3000. Health: `http://127.0.0.1:3000/api/health`. This is a service-connection shell, not the Phase6 monitoring dashboard. No DB/Groq calls or scheduled monitoring occur yet. Ctrl+C stops both processes.

```powershell
npm.cmd run check
npm.cmd test
npm.cmd run test:coverage
npm.cmd run build
npm.cmd start
```

`check` runs lint, formatting, strict types, coverage tests and production build. `start` launches the compiled API. In development mode it serves API only; after production configuration and build, it serves the compiled frontend from the same port too. Production requires DATABASE_URL and external scheduling requires a secret >=32 chars; Groq can remain unavailable with future feature fallback. No migration/container scripts exist until Phase3/12. Exact execution results are recorded in [Technical review](FINAL_REPORT.pdf), not implied by this command list.

## External setup order

| Label / phase        | Your action when requested                                                                                                               | Where the value goes                                                                                   |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| STEP 1 / Phase 3     | Create/sign into [Neon](https://neon.com/), remain Free; select a development branch and copy connection strings. Do not use production. | Local `DATABASE_URL`; same-branch direct `DIRECT_URL`.                                                 |
| STEP 2 / Phase 3     | Start Docker Desktop. Project will supply a disposable isolated PostgreSQL configuration.                                                | `TEST_DATABASE_URL`, supplied locally by project; never Neon dev/prod.                                 |
| STEP 3 / Phase 7     | Create/sign into [Groq Console](https://console.groq.com/), remain Free; create an API key and confirm model/limits.                     | Local `GROQ_API_KEY`. Keep model configurable.                                                         |
| GitHub / Phases 2–11 | Provide desired repository location/name when needed; sign in through your normal Git/GitHub flow.                                       | No GitHub token in application `.env`; CI secrets only if actually necessary.                          |
| STEP 4 / Phase 13    | Confirm Render Free/no-card eligibility; create separate production Neon branch/project; configure cron-job.org.                         | Production DB/Groq/scheduler secrets in Render; matching scheduler secret in cron-job.org auth header. |

No paid plans, billing activation or card entry. If a provider requires a card, stop that provider setup and report it; alternatives require approval. Render account eligibility, actual free operation and policy compliance remain pending. No Render deploy token, cron-job.org API key or Neon management API key is required by the proposed manual setup. Do not collect unnecessary credentials.

## Next action: Neon development connection strings (Phase 3 prerequisite)

1. Sign in to Neon and choose the Free plan without adding billing/card details.
2. Create/select a development project/branch; do not use a production database. Keep development and future production separate.
3. Open Connect. Copy the PostgreSQL URL with connection pooling enabled into root `.env`, STEP1, `DATABASE_URL=`. Preserve TLS parameters such as `sslmode=require`.
4. Disable pooling in the connection dialog and copy the direct URL for the **same branch/database** into `DIRECT_URL=`.
5. Save locally; tell the agent only that both values are added. Do not paste the URLs in chat or tracked files.
6. Start Docker Desktop for isolated database integration tests. If it requests setup/terms/admin action, finish that locally; do not authorize paid cloud resources.

No Groq key, hosting account, GitHub token or scheduler configuration is needed for the next database phase. Existing pooled/direct credentials stay backend-only; the project will verify connectivity and migrations during Phase3, not assume success from filled fields.

## Environment reference — validated contract

| Variable                   | Required when / value guidance                                                                             |
| -------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`                 | Supplied: development locally, production in hosting.                                                      |
| `PORT`                     | Supplied local 3000; respect Render-provided port in production.                                           |
| `LOG_LEVEL`                | Supplied `info`; validation/redaction in Phase 2.                                                          |
| `DATABASE_URL`             | Phase 3: Neon **development** pooled PostgreSQL URL with TLS parameters; production value stays in Render. |
| `DIRECT_URL`               | Phase3: direct migration URL for same development branch, selected Prisma7.                                |
| `TEST_DATABASE_URL`        | Phase 3: isolated local/container PostgreSQL; never share dev/prod.                                        |
| `GROQ_API_KEY`             | Phase 7: backend-only key.                                                                                 |
| `GROQ_MODEL`               | Supplied candidate `openai/gpt-oss-120b`; verify account access.                                           |
| `LLM_MAX_CALLS_PER_HOUR`   | Supplied 20; application must reject/cap higher values.                                                    |
| `MONITOR_TARGET_URL`       | Supplied fixed `https://httpbin.org/anything`; not public user input.                                      |
| `MONITOR_INTERVAL_MINUTES` | Supplied 5; assessment cadence cannot silently change.                                                     |
| `SCHEDULER_MODE`           | Supplied internal locally; proposed external in production; no dual scheduling.                            |
| `SCHEDULER_SECRET`         | Phase 13: securely generated locally; required for external mode, empty now.                               |

When asked to enter a value, open local `.env`, find its numbered section, replace only the blank field, save, and report only that the step is complete. Do not print/share the value. Never prefix any secret with `VITE_`. Empty DB/Groq fields are intentional until the relevant phase; startup mode validation must explicitly define which features require them.

Troubleshooting: if Docker info reports unavailable Linux engine, start Docker Desktop and verify it is ready before tests. If a DB connection fails, check correct branch, TLS, pooled/direct purpose and secret syntax without printing the URL. If model/429 errors occur, check Groq account limits and selected model, not automatic upgrades. GitHub origin/main is configured and publication verified; use git status/log to check current sync. If `.env` appears tracked, stop and repair ignore/tracking before adding real secrets; `.gitignore` does not untrack existing files. If port3000/5173 is occupied, stop only your known previous dev process or set matching API/proxy ports; never terminate unrelated services. Node22.14.0/npm11 is the tested baseline; newer majors need compatibility review.
