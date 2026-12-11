# Final deployment and handover report

Verified 2026-12-11, starting 13:40 UTC (18:40 Asia/Karachi).

## Delivery status

Phases 0-12 are implemented and verified. Phase 13 is deployed with operational qualifications below. Phase 14 technical review and handover are complete; evaluator submission has not been sent. This report supersedes earlier proposed deployment and phase-approval entries retained as history.

- Application: https://pulse-ai-1-ikvd.onrender.com/
- Repository: https://github.com/ali-bakht-jafry/Pulse-AI
- Final reviewed application revision: 840a3608880c086bd5192c69d8640972425891d0. The live site now exposes the corrected workspace-brand-name attribute, confirming delivery of the final frontend correction. Exact Render deployment metadata was not inspected.
- Hosted CI: [run 48795877827](https://github.com/ali-bakht-jafry/Pulse-AI/actions/runs/48795877827), completed successfully; 155 unit/UI and 46 isolated PostgreSQL tests, lint, formatting, types, builds, dependency audit, container restrictions, browser/accessibility checks and 55 responsive combinations passed. All 201 tests and the full listed pipeline passed on the final application revision.

## Public verification

GET /, /api/health, /api/ready, /api/records?pageSize=1 and /api/ai/usage returned 200. The root serves the dashboard, not an API 404. Public history contained 69 actual records at inspection; the latest requested at 13:40:02.306 UTC completed with HTTP 200 and approximately 874ms latency. Unauthenticated POST /api/monitor/trigger returned 401.

User supplied cron-job.org evidence of successful HTTP 200 execution at 18:40:16 local time. This verifies successful scheduler transport/authentication; a 200 may represent a completed or deduplicated slot and alone does not prove which process executed the outbound request. Development and deployed processes may share a database.

Deployed AI usage showed two successful provider calls (one intent, one answer), 1046 input tokens and 240 output tokens, no unknown usage, 18 of 20 calls remaining in the trailing hour. The displayed USD value is an equivalent paid estimate, not a billed charge. Earlier controlled development tests also verified structured output, SSE and payload summaries; provider availability is not guaranteed indefinitely.

Public desktop/mobile browser checks found no runtime errors or375px horizontal overflow. A full axe audit identified the brand accessible-name mismatch; the final correction references the visible brand text using aria-labelledby, including when collapsed. This is a small frontend correction after the cited application CI revision; Local full axe checks passed expanded desktop, collapsed desktop and mobile, including the saved collapsed preference. Seven dashboard component tests and a frontend production build passed during correction review; Hosted CI run48795877827 subsequently passed the complete pipeline on840a360.

## Operations and remaining account checks

1. Confirm Render uses a separate production Neon database. Separation from development is not verified; do not reset or seed the live database. Apply existing migrations explicitly with the documented tooling before switching to a new database.
2. Rotate any previously exposed database, Groq or scheduler credentials in their respective provider dashboards, then update Render and the cron Authorization header. Rotation is not verified. Never commit credentials or put backend secrets in VITE variables.
3. Render settings: NODE_ENV=production, SCHEDULER_MODE=external, DATABASE_URL=<production pooled TLS URL>, GROQ_API_KEY=<server-only key>, SCHEDULER_SECRET=<at least 32 characters>. DIRECT_URL belongs to explicit migration tooling where required. Render supplies PORT; the application must listen on it. Save and deploy after environment changes. Do not wrap provider dashboard values in literal quote characters.
4. cron-job.org: every five minutes, POST https://pulse-ai-1-ikvd.onrender.com/api/monitor/trigger, Content-Type: application/json, Authorization: Bearer <same scheduler secret>, body {}. No secret in the URL. Inspect execution history and response outcome after credential changes.
5. Render Free can idle after 15 minutes without incoming traffic and wake slowly; cron-job.org has a 30-second timeout. A cold-start timeout is possible. Existing five-minute monitoring is functional workload, not a separate artificial keep-alive. Failed scheduling slots are not automatically backfilled.
6. Monitor Render instance-hour/outbound quotas, Neon compute/storage/transfer and Groq limits. Free services do not guarantee uninterrupted 24/7 monitoring. No paid resources or plan activation were performed. Current account eligibility and billing configuration remain the account owner's responsibility.
7. For incidents: inspect actual baseline, current latency and severity; AI explanations are hypotheses. Low sample counts legitimately produce no incident. AI quota/provider failures should retain deterministic facts and fallbacks.
8. If the site fails: inspect Render startup logs, /api/health and /api/ready; readiness failure suggests database/configuration trouble. Review scheduler event details and the latest requestedAt timestamp before assuming success. A 200 trigger can be a deduplicated slot. Never paste keys or connection strings into shared logs.

## Known limitations and acceptance

No Render dashboard or deployment-log access was available for this final review. Production database isolation, exposed-secret rotation, independent scheduler ownership, long-duration uptime, actual account free-tier capacity and evaluator repository access are not certified. Runtime settings exercised in local/CI containers do not establish every Render host restriction. Residual upstream image advisories remain disclosed in [Technical review](CONTAINER_REVIEW.md); no claim of a vulnerability-free image is made.

The public dashboard is intentionally unauthenticated for assessment review and displays monitoring data. Do not send confidential payloads to it. The application and technical handover are ready for review with the qualifications above. Submission to recipients, repository visibility changes and paid upgrades require separate explicit instructions.
