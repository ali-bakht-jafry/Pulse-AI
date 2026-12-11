# Deployment plan â€” Proposed, not deployed

## Live deployment

The application is live at https://pulse-ai-1-ikvd.onrender.com/ on Render with external cron-job.org scheduling. Public checks and the user's successful scheduler event are verified on 2026-12-11. See [final report and operational runbook](FINAL_REPORT.pdf) for environment labels, scheduling, troubleshooting and account-side checks. Earlier proposed/rehearsal instructions below describe historical or local configurations; they do not override this delivery status.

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

## Container-first workflow (DEC-010)

Containers moved to Phase2A before database/feature implementation; Phase12 is now hardening/review. Added root Dockerfile stages base/dependencies/development/build/production-dependencies/production, `.dockerignore`, and `compose.yaml`. Base uses Node22 Debian slim with pinned npm11.2.0 and non-root node user; review/pin registry digests before deployment. Production installs API production dependencies only, includes compiled API/web output and process-liveness healthcheck. No environment file or build secret is copied; production secrets supplied at runtime.

Default Compose starts API/web only, exposes host-loopback ports3000/5173, uses source-only read-only binds and API health dependency. Web has only server-side proxy/polling configuration; no DB/Groq credentials. `check` service (tools profile) builds and runs npm checks in image, no host dependency mounts or secret env_file. `postgres-test` (test profile) is disposable PostgreSQL17 with test-only published loopback port55432/tmpfs; it is not the Neon development DB. No database migrations/reset run automatically. No automatic deletion of persistent data/volumes is part of this workflow.

2026-12-11: actual development and production images built; container checks, API/web proxy, production health/assets/security boundaries and isolated PostgreSQL verified. Corrected checker rerun passed all checks and29 tests after removal of outer NODE_ENV=test; frontend assets build in production mode. Local container verification does not imply Neon/schema/monitoring/AI or cloud deployment acceptance. Details in [Technical review](FINAL_REPORT.pdf). References: [Compose profiles](https://docs.docker.com/compose/how-tos/profiles/), [Vite proxy](https://vite.dev/config/server-options).

Commands from project root once Docker Desktop is running:

```powershell
docker compose up --build
docker compose --profile tools run --rm --build check
docker compose --profile test up -d --wait postgres-test
docker compose down
```

Visit `http://127.0.0.1:5173`; shutdown preserves no durable test DB because test service is explicitly tmpfs. Source edits hot-reload; manifest/lock/config changes need rebuild. Rebuild images before check commands to avoid stale code. Do not run volume-deletion/reset commands against real data. API/Groq functionality still follows feature roadmap and is not added by containerization.

DEPLOY-001/002, PROJ-008/009. Preferred single multi-stage Docker image: build React/Vite and backend, run Express serving compiled frontend plus REST/Socket.IO. External Neon PostgreSQL and Groq; cron-job.org invokes authenticated monitoring work every five minutes. Local Docker images/runtime and a disposable test database are verified. No cloud hosting/database/scheduler or CI/CD pipeline has been created.

Phase2 implements Express production static delivery and safe API404 boundaries. Phase2A verifies actual Docker runtime, compiled frontend/assets and Vite proxy. This does not verify hosting, Neon DB readiness, scheduling, Socket.IO or AI. Phase1 selects the deployment shape while retaining the provider feasibility gate below. Build with `npm run build`; compiled API entry `apps/api/dist/main.js`; frontend output `apps/web/dist`. No automatic deploy/migration at start.

## Provider evidence checked 2026-12-10

| Provider       | Published behavior / unresolved limits                                                                                                                                                                                                                                                                     |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Render Free    | Idle spin-down after 15 minutes without inbound HTTP/WebSocket messages; spin-up about one minute; 750 workspace instance-hours/month; ephemeral disk; possible restarts and outbound-traffic suspension. Account-specific no-card eligibility must be checked. [Free docs](https://render.com/docs/free). |
| Neon Free      | 100 CU-hours/project/month, 1 GB/project, 5 GB transfer/project, automatic scale-to-zero after five idle minutes. No credit card required. Usage caps can suspend compute. [Pricing](https://neon.com/pricing).                                                                                            |
| Groq Free      | Model capabilities and organization request/token caps; see [AI](AI.md), [AI_COST](AI_COST.md). Account/model smoke test pending.                                                                                                                                                                          |
| cron-job.org   | Free; custom auth headers and POST supported; normal timeout 30s; no punctuality guarantee. [FAQ](https://cron-job.org/en/faq/).                                                                                                                                                                           |
| GitHub Actions | CI service/database containers proposed. Repository visibility, included minutes/storage and account eligibility must be verified before activation.                                                                                                                                                       |

Cold-start mismatch: Render wakeup may exceed scheduler timeout. Do not return success before durable monitoring completion merely to hide this failure. Incident AI enrichment must not extend trigger response time. Persistent duplicate protection remains necessary after retry/timeouts.

Capacity estimate, not observed usage: always-active 0.25 CU database for 30 days uses `0.25 * 24 * 30 = 180 CU-hours`, exceeding the current 100 allowance. Five-minute queries may prevent five-minute idle suspension, especially with dashboard reads. Development/production branches can share project limits. Measure actual compute and idle behavior; do not promise indefinite free five-minute monitoring.

Policy verification is incomplete: Render's [acceptable-use page](https://render.com/acceptable-use) did not expose substantive policy text in the extracted view. No artificial keep-alive is proposed, only actual work. Deployment must review current terms/policies and account requirements; do not imply approval based on absence of an extracted prohibition.

If constraints cannot be satisfied, report evidence and propose an approved alternative before changing hosting or cadence. Options to investigate include a shorter documented evaluation window or a genuinely free eligible alternative host/database; neither is approved and neither removes the assessment's five-minute requirement. No paid workaround or card entry authorized.

## Proposed delivery sequence

1. Reverify provider eligibility/policies/limits and finalize capacity mitigation.
2. Use separate production Neon credentials; review and explicitly apply approved migrations. Never reset production.
3. Build/test multi-stage image locally; include only required runtime files, non-root user, correct port binding (`0.0.0.0`, provider PORT), secret exclusions.
4. Configure Render Free service and backend-only secrets from [SETUP](SETUP.md). Confirm health/readiness and same-origin frontend/socket routing.
5. Configure cron-job.org POST every five minutes to the approved trigger path, auth header with matching SCHEDULER_SECRET, external mode only. Verify unauthorized, duplicate, overlap, normal completion, and timeout/restart behavior.
6. Observe real execution history and database timestamps; verify browser live data, reconnect recovery, AI quota/fallback/usage and incident behavior.
7. Record real URL, verification window, measured capacity and gaps. Configure authorized CD only after explicit deployment approval; manual approval gate proposed.

Docker Compose foundation now arrives in Phase2A; Phase12 reviews image security/size, production runtime, healthchecks, networking, optional local reviewer PostgreSQL with named volume and data persistence. Integration-test PostgreSQL remains separate/disposable; schema tests arrive Phase3. Never bake `.env` into an image. Nginx remains unjustified.

Rollback proposal: redeploy known image/commit after approval; keep migrations backward compatible where possible. Database rollback may lose data and requires explicit review/approval, not automatic destructive SQL. Readiness errors should identify dependency unavailability safely; liveness should not unnecessarily wake Neon. Troubleshooting: Docker engine readiness, port binding, TLS DB URL, correct branch, socket transport, scheduler response time/auth, quota reservations, token headers, provider suspension. Final commands and CI/CD files await their implementation phases.
