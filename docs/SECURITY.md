# Security requirements and proposed controls

## Final deployment review

The live external trigger rejects missing authentication with401. Previously exposed credential rotation and separate production database identity are not verified; these remain account-side actions. Local/CI runtime restrictions are verified, but equivalent Render host settings were not inspected. Residual upstream image advisories are disclosed in CONTAINER_REVIEW.md. See FINAL_REPORT.pdf for current operational qualifications; earlier proposed-control wording below is historical.

## Phase12 runtime controls

Implemented and exercised restricted production/CI runtime: non-root UID1000, read-only root, ALL capabilities dropped, no-new-privileges,128 process limit,512MiB memory/1CPU, bounded noexec temporary space and loopback-only rehearsal port. Production omits package managers/compiler/Prisma CLI and contains no baked env. Base digest is pinned; current Debian package upgrades are applied during production build. Runtime checks are in scripts/verify-container.mjs and hosted CI. Scan findings, residual upstream advisories and refresh policy are recorded in CONTAINER_REVIEW. No scanner result is a security guarantee.

Phase2 implemented: server-only environment loading/validation, secret redaction, minimal request logging, generated request IDs, Helmet headers, bounded JSON, safe errors, local API rate limiting, isolated-test URL validation and frontend health validation. Database/scheduler/AI/socket controls below remain future implementation. PROJ-005–009. Threats: public API/LLM abuse, leaked secrets, scheduler replay/overlap, SQL/prompt injection, malicious remote payloads, oversized content, and accidental production test writes.

| Boundary           | Required control                                                                                                                                                              |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Secrets            | Local ignored `.env`, tracked placeholder example, production secret store. No secrets in frontend, URLs, logs, Markdown, commits, or Docker layers.                          |
| Public REST/socket | Zod validation, allowlisted filters/sorts, bounded body/result sizes and ranges, safe errors, HTTP security headers, reasonable rate limits.                                  |
| Scheduler          | Dedicated secret in auth header, constant-time comparison where appropriate, external-mode gating, persistent slot/lease idempotency, bounded execution; never public writes. |
| Database           | TLS, ORM/parameterized reads, least-privilege credentials where feasible, isolated test identity, no destructive migration without approval.                                  |
| AI                 | Allowlisted query intents, bounded reads, untrusted input separation, no arbitrary SQL/tools, persistent global quota, deterministic fallback.                                |
| Remote HTTP        | Fixed approved target configuration, finite timeout/size, untrusted body handling, no arbitrary user-controlled target URLs or unsafe redirects.                              |
| Browser            | React text rendering, no raw HTML injection, safe JSON inspection, same-origin production; CORS only if justified.                                                            |
| Logging            | Pino redaction: auth headers, API keys, scheduler secrets, DB URLs, user-sensitive prompt/payload fields. Safe correlation IDs.                                               |

No dashboard login is proposed for evaluator access; this does not authorize exposing privileged routes or secrets. Public AI budget abuse needs layered request limiting and concurrency caps; in-memory per-IP limiting has restart/proxy limitations and cannot replace persistent global quota. Trust-proxy settings must match Render's actual network topology to prevent spoofed addresses.

Prompt-injection defenses are boundaries rather than a promise of perfect textual filtering. User/database payloads cannot authorize database operations. Reject invalid intent/output schemas; give the answer model only retrieved minimal facts, never credentials or privileged tools. Label generated causal explanations as hypotheses.

Dependency security: pinned compatible stable versions and lockfile, inspect relevant advisories during initialization/CI review, review new dependencies and licenses. Docker uses a suitable maintained base, non-root runtime where feasible, explicit build inputs and secret exclusion in a future `.dockerignore`. No billing/card activation, automatic deploy, secret commits, or production reset. Provider policies/account eligibility must be checked before provisioning. Reassess threat model and verify these controls in Phase 14; no completed security audit is claimed.
