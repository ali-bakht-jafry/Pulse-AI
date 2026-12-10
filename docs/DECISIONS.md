# Decision log

## DEC-011 — Development connection setup and repository target

- Date: 2026-12-11.
- Context: user provided `https://github.com/ali-bakht-jafry/Pulse-AI.git` and pasted one pooled Neon URL at the end of local `.env`, asking to configure it.
- Decision: move the provided URL into DATABASE_URL, derive DIRECT_URL by removing only the Neon hostname's pooler suffix, preserve credentials/database/TLS/query parameters, and remove the unassigned pasted line. Both endpoints passed authenticated TLS SELECT1 through an ephemeral PostgreSQL client container. No schema changes, migrations, resource provisioning or monitoring calls performed.
- Decision: configure origin to the exact user-provided repository; remote inspection found no refs. Credential-manager account exists; final write permission is established by actual push, not inferred from read access. Publish the verified setup/container milestone under DEC-010 after exact-file staging and secret checks.
- Alternatives: request the same connection again, expose it in tool output, invent a new database or silently start Phase3 schema implementation.
- Reason: complete authorized configuration with safe verification and honor the standing milestone-publication instruction.
- Trade-offs: connectivity does not prove Prisma integration or an empty database; Phase3 schema work remains separate. Initial client check used Windows text-mode stdin and appended CR to a URI parameter; binary UTF-8 stdin corrected the checker, and both endpoints then passed. No secret values are stored in this log.
- Approval: **User-provided connection/repository and explicit configuration request**, plus prior commit/push authorization. Credentials remain solely in ignored local `.env` and API runtime environment.

## DEC-010 — Container-first workflow and regular GitHub publication

- Date: 2026-12-10.
- Context: user explicitly moved containers ahead of feature development and requested pushes after each phase or substantial step, with GitHub connection forthcoming.
- Decision: add Phase2A now: development API/web containers, container-based checks, isolated test PostgreSQL and multi-stage production image. Verify actual image/runtime before Phase3 feature development; Phase12 becomes container hardening/regression review. Bind source only, retain Linux dependencies in images, inject backend secrets at runtime and never supply them to the web container/build.
- Decision: standing authorization for scoped, meaningful commits/pushes after verified phases/major steps once account access and intended repository/branch are established. No automatic commit/push before the pending GitHub connection/target is available. No force-push, history rewrite, visibility change, repository creation or deployment authorization implied. Inspect/stage only intended secret-free files and run relevant checks before publication; report commit/hash and push outcome.
- Alternatives: postpone containers until12; repeatedly ask for permission to push despite user's explicit instruction.
- Reason: keep dev/test/runtime consistent early, capture reviewable milestones and honor latest workflow.
- Trade-offs: Docker engine needed now; image/build/runtime checks cannot be claimed from Compose syntax validation. Existing global Git identity is configured but does not establish GitHub authentication or a remote target.
- Approval: **Explicit latest user instruction**. Earlier no-automatic-push rules are superseded only within this scope. User will connect GitHub; no remote currently configured.

Append significant decisions; never silently replace old entries. Date: 2026-12-10, user timezone Asia/Karachi. Approval to create initial design documents is not approval of their proposed designs.

## DEC-007 — Delegated design and local initialization

- Date: 2026-12-10.
- Context: after Phase 0, user explicitly approved Phase 1 and asked to perform initialization/setup/design automatically until user input is needed.
- Decision: finalize routine design choices under delegated authority, complete Phase 2 local setup and verification, stop before Phase 3 cloud integration needs Neon credentials and Docker readiness. No repeated Phase 2 permission request is necessary.
- Alternatives: stop after design and ask again despite the user's broader instruction; begin later database-dependent implementation without credentials.
- Reason: honor latest user authorization while preserving credential, billing, deployment, and repository publication boundaries.
- Trade-offs: report local setup separately from future monitoring/AI functionality; no cloud capacity limitation is treated as resolved.
- Approval: **Approved by latest user instruction**; specific design defaults are selected under this delegated authority, not claimed to have been individually chosen by the user.

## DEC-008 — Phase 1 finalized defaults (supersedes proposed status of DEC-003–006)

- Date: 2026-12-10.
- Context: implementation needs stable workflow, schema and transport semantics.
- Decision: modular monolith with npm workspaces `apps/api` and `apps/web`; ESM and strict TypeScript. HTTP POST fixed target, 10-second request timeout, 256 KiB response cap, no automatic monitor retries. UTC storage; user-local dates use explicit validated IANA timezone. Success = 2xx. Baseline = prior 24h successes, current excluded, minimum 12, strictly >2x warning, >=4x critical; one immutable incident per record with enrichment lifecycle only. Monitoring engine is comprehensive test focus.
- Decision: database transaction advisory locks for execution claim and global AI reservation, UTC five-minute unique slots, 60-second leases, never replay an expired/uncertain outbound slot; next slot can resume only after the lease expires. At most 20 physical AI attempts in trailing 60 minutes, no hidden SDK retries; 60-second bounded cache keyed by committed data revision and intent. No automatic retention deletion initially; cap bodies and review storage before deployment.
- Alternatives: split deployment, in-process locks, unrestricted SQL, retry unknown HTTP work, process-only budget, event replay infrastructure.
- Reason: small architecture with explicit uncertainty handling, safe query boundaries, durable quota and recoverable browser state.
- Trade-offs: missed slots after crash remain visible gaps; no exactly-once external HTTP guarantee; two-call chat reduces available chats; hosting feasibility remains a deployment gate.
- Approval: **Selected under delegated Phase 1 design authority**. Implementation contracts are documented in ARCHITECTURE, DESIGN, DATABASE, API and AI; runtime functionality remains unimplemented.

## DEC-009 — Compatible stable tooling

- Date: 2026-12-10.
- Context: latest Prisma points to v8 RC; latest TypeScript exceeds typescript-eslint peer support; latest jsdom requires newer Node than installed 22.14.0.
- Decision: select Prisma 7.10.1 family for Phase 3 with PostgreSQL adapter; pin TypeScript 5.9.3, use compatible jsdom 26.1.0 and Node 22 type declarations; exact dependency versions/lockfile in Phase 2. Keep system Node unchanged.
- Alternatives: update global Node, adopt prerelease Prisma, ignore peer/engine failures.
- Reason: stable versions compatible with current runtime and lint tooling. Use Tailwind v4 Vite plugin and ESM configuration.
- Trade-offs: older compatible tooling must be reviewed for advisories and actual build/test compatibility; unneeded feature dependencies arrive in their own phases.
- Approval: **Selected under delegated setup authority**; package installation and real checks will determine compatibility.

## DEC-001 — Source precedence and selected scope

- Context: PDF permits multiple stacks/AI options; master fixes choices.
- Decision: PDF primary source; apply additive master constraints; select Option B and listed stack. Use GitHub, satisfying PDF p1 and p7.
- Alternatives: Options A/C, alternative stacks, GitLab.
- Reason: explicit user selections; GitHub satisfies stricter submission wording.
- Trade-offs/consequences: expanded scope beyond minimum; only one AI enhancement selected.
- Approval: **Approved** as user-directed project constraints; runtime work not yet approved.

## DEC-002 — Phase 0 artifacts and environment labels

- Context: user requested phased execution and one-by-one credential guidance.
- Decision: create 21 Markdown documents, `.gitignore`, placeholder-only `.env.example` and ignored local `.env`; preserve source files. No app initialization/install/database/deployment.
- Alternatives: wait to add environment files in Phase 2.
- Reason: user approved concrete Phase 0 plan including environment files.
- Trade-offs/consequences: names remain proposed until environment validation; docs must be updated with implementation.
- Approval: **Approved**, user's explicit "Approved," following Phase 0 report.

## DEC-003 — Topology and scheduling

- Context: selected services and five-minute monitoring requirement.
- Proposal: modular monolith, same-origin compiled frontend, internal local cron or external authenticated trigger, shared service and persistent execution claims.
- Alternatives: split frontend/backend hosting; internal-only production scheduler.
- Reason: fewer services and durable coordination; internal scheduling alone stops when host sleeps.
- Trade-offs/consequences: free hosting may not meet timing/capacity; policy/account eligibility pending.
- Approval: **Proposed**, Phase 1 design and Phase 13 feasibility gates required. See [DEPLOYMENT](DEPLOYMENT.md).

## DEC-004 — Incident baseline and semantics

- Context: PDF requires latency >2x average but leaves baseline unspecified.
- Proposal: preceding 24-hour successful same-endpoint samples, current record excluded, minimum 12, warning >2x, critical >=4x, one incident per record; insufficient data yields no latency incident.
- Alternatives: last N samples, all requests, shorter window, grouped incident lifecycle.
- Reason: predictable measurable baseline and cold-start behavior.
- Trade-offs/consequences: slower startup, failure events displayed separately, thresholds need approval.
- Approval: **Proposed** only. Full policy in [DESIGN](DESIGN.md).

## DEC-005 — AI intents, quota, streaming

- Context: safe grounded chat and persistent max 20 calls/hour across all features.
- Proposal: allowlisted validated read intents, PostgreSQL serialized trailing-hour reservations, conservative token estimates, bounded revision-aware memory cache; nonstreamed intent followed by streamed grounded answer.
- Alternatives: arbitrary generated SQL, process-only quota, single unvalidated response.
- Reason: safety, restart/concurrency correctness, provider structured-output limitation.
- Trade-offs/consequences: chat typically uses two physical calls; provider token quotas can bind first; reservation uncertainty consumes budget.
- Approval: **Proposed** implementation details; constraints (safe queries, persistent max 20) are user requirements. See [AI](AI.md), [AI_COST](AI_COST.md).

## DEC-006 — Core test focus

- Context: comprehensive tests required for one core component.
- Proposal: monitoring engine with injected dependencies plus real isolated DB integration coverage for coordination.
- Alternatives: history API or assistant alone.
- Reason: monitoring spans essential data collection/failure/persistence/publication path.
- Trade-offs/consequences: isolated database engine needed for concurrency claims; coverage targets still proposed.
- Approval: **Proposed**, confirm in Phase 1. See [TESTING](TESTING.md).
