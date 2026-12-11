# Agent instructions

## Current authorization and delivery

The user's latest request authorizes completion and verification of remaining Phases13/14, documentation and routine verified GitHub pushes. Render and cron were configured by the user. Finish technical handover without repeated approval; no paid resources, destructive database work, visibility changes or sending submissions are authorized. Current evidence and qualifications are in docs/FINAL_REPORT.md. Earlier scope limits below are historical.

PulseAI (provisional name) is the Techmanion full-stack assessment: real-time HTTP monitoring plus selected Option B, LLM-Powered Insights. The assessment PDF is the primary requirements source; [Master_prompt.txt](Master_prompt.txt) adds the user's project constraints. Report conflicts before implementation.

## Session initialization

Read this file, [progress](docs/PROGRESS.md), [phases](docs/PHASES.md), [decisions](docs/DECISIONS.md), [requirements](docs/REQUIREMENTS.md), and task-specific documentation in that order. Inspect Git status and existing files. If Git is not initialized, record that fact. Resume only the approved scope.

## Approval workflow

Latest authorization: user supplied the Groq key in ignored.env and approved Phase12 container hardening/review, including controlled live provider verification and routine verified push. Proceed without repeated approval. No cloud deployment, paid resources or destructive database changes. Prior scope limits below are historical.

Latest authorization: user explicitly requested completion through Phase11, approving Phases7-11 together. Implement, verify and push each phase without repeated approval. Continue mocked-provider/fallback and CI work while Groq key is pending; never claim a live provider test without evidence. No deployment, paid services, destructive DB reset or Phase12+ work authorized.

Latest authorization: user approved both Phase5 REST/realtime and Phase6 dashboard, with professional UI using the requested ui-ux-pro-max GitHub skill. Complete and verify both, retain container-first development and per-phase pushes. No new approval between these phases; AI remains Phase7+.

Delivery status: Phases5/6 completed and verified, Phase5 published as7974510 and Phase6 milestone recorded in Git history. See PROGRESS for137 unit/integration tests, actual browser/runtime evidence and scope limitations. Phase7 AI foundation is next and requires new authorization; no further development is authorized automatically. Development API/web remain running with real monitoring.

Earlier authorization (history): user explicitly requested completion of both Phase3 (database integration) and Phase4 (monitoring engine), including their planned verification and per-phase GitHub pushes. Proceed through both without another phase approval. Apply reviewed additive migrations only to supplied development Neon; automated fixtures/reset/CRUD tests only in guarded disposable PostgreSQL. No paid resources, destructive development migrations, AI work or later phases authorized.

Latest steering (2026-12-10, DEC-010): container-first development is required before database/feature work. Phase2A prepares Dockerfile/Compose and must verify actual container startup once the engine is available; Phase12 becomes container hardening/review. User authorizes meaningful commits and pushes after each verified phase or substantial step once GitHub is connected and the intended repository/branch identified. Do not request permission again for those routine pushes. Never include secrets/generated dependencies, force-push, change visibility, or deploy without separate authorization. This later instruction supersedes earlier no-automatic-commit/push language; original master prompt remains unchanged as history.

Earlier user authorization (history) (2026-12-10): Phase 1 approved, with explicit instruction to proceed automatically through local initialization/setup/design work that needs no user input. This authorizes Phase 2 as well. Finish and verify that scope; stop at the Neon/Docker prerequisites for Phase 3. No cloud provisioning, paid plans, commit, push, or deployment authorization is implied. This later user instruction takes precedence over requiring another Phase 2 approval. See DEC-007 and PROGRESS for scope/evidence.

Before every phase, inspect the project and present objective, scope, file changes, technical choices, dependencies, risks, acceptance criteria, and checks. Obtain explicit approval before edits. Approval of one phase does not authorize the next. Significant deviations require renewed approval. Phase 0 includes approved documentation, `.gitignore`, `.env.example`, and a placeholder-only local `.env`.

After each phase, run applicable checks, inspect results, fix scoped issues, update affected documents plus PROGRESS, DECISIONS when needed, and CHANGELOG. Report phase, changes, decisions, commands/results, requirements covered, issues, documentation, suggested commit, and next approval checkpoint.

## Selected stack

Backend: Node, Express, strict TypeScript, Prisma, PostgreSQL/Neon with JSONB, Axios, node-cron, Socket.IO, Zod, Pino. Frontend: React, TypeScript, Vite, Tailwind, Recharts, TanStack Query, Hooks. AI: official Groq SDK, configurable `openai/gpt-oss-120b` initially, node-cache. Testing: Vitest, Supertest, React Testing Library, isolated Docker PostgreSQL. Tooling: ESLint, Prettier, GitHub Actions, Docker/Compose. See [stack](docs/STACK.md).

## Mandatory rules

- Keep a modular monolith with transport, services, validation, and persistence separated. Never give the LLM arbitrary SQL access.
- Persist monitoring results before broadcast. Use one monitoring service for internal/external scheduling; protect against duplicate and overlapping execution.
- Enforce at most 20 provider calls in an hour across all AI features, including retries, with persistent accounting. Estimate tokens before calls; record actual usage when available.
- Never fabricate monitoring records, statistics, passing tests, deployments, or provider availability. Fixtures are allowed only in clearly isolated tests.
- Never expose or print secrets. Ignore local environment files; keep tracked examples placeholder-only. No backend secrets in `VITE_` variables. Validate input and redact logs.
- No paid plans, billing activation, payment-card requirements, arbitrary model frameworks, Redis, vector databases, LangChain, or LangGraph without explicit scope changes.
- Never commit, push, deploy, rewrite history, force-push, change repository visibility, destroy databases, or delete user changes without explicit authorization.
- Tests must mock external HTTP/LLM calls and use an isolated database; no integration-test writes to Neon development/production.
- Mark designs Proposed until approved and functionality Implemented only after verification. Maintain requirement traceability and concise documentation.

Detailed rules: [RULES](docs/RULES.md). Security: [SECURITY](docs/SECURITY.md). Tests: [TESTING](docs/TESTING.md). Current authorization and state live in [PROGRESS](docs/PROGRESS.md).
