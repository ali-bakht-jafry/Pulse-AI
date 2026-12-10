# Testing strategy — selected design and implemented foundation

2026-12-11: all29 foundation tests/lint/types/coverage/build executed in Linux check image. Actual dev API/web proxy and production health/assets/404/non-root/secret boundaries verified. Disposable PostgreSQL passed authenticated TCP and temporary SQL transaction; not Prisma schema testing. Checker-level NODE_ENV=test removed so later production build uses correct mode; final result in PROGRESS.

Phase1 selection: monitoring engine comprehensive core; target>=90% statements/lines/functions and>=85% branches for that module once implemented. Phase2 foundation tests validate environment safety, HTTP middleware boundaries, and real UI health/error behavior; these do not meet comprehensive monitoring acceptance. Root Vitest projects separate Node API and jsdom UI environments. Coverage reports text/HTML/LCOV; no global threshold used to misrepresent incomplete features. See DEC-007–009 and [PROGRESS](PROGRESS.md) for actual results.

TEST-001–003, UI-004, AI-005–009, PROJ-001–007. Foundation tests/configuration/scripts are implemented in Phase2. Selected core components: monitoring engine, history persistence/API, realtime delivery, incident logic, AI intent/quota gateway. Monitoring engine is selected for comprehensive testing because it connects scheduling, outbound IO, measurements, persistence, failure handling, and broadcast ordering. Foundation coverage is not monitoring-engine coverage.

## Planned checks

| Layer                | Tools                                             | Meaningful behaviors                                                                                                                                                       |
| -------------------- | ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Monitoring unit      | Vitest with injected clock/HTTP/repository/events | Fresh JSON transmitted, monotonic latency, success/non-2xx, timeout/network error, bounded body, persist-before-publish, DB failure prevents publication.                  |
| Database integration | Vitest, Docker PostgreSQL                         | Unique slot/run/incident constraints, overlapping/duplicate claims, lease recovery, persistence retrieval, atomic AI reservations.                                         |
| HTTP integration     | Supertest                                         | Filter/pagination/sort validation, result ranges, details/404, safe errors, protected trigger unauthorized/duplicate/busy behavior.                                        |
| Frontend             | React Testing Library, Vitest                     | Table/metrics rendering, loading/empty/error states, filters, JSON inspection, reconnect refetch, chat fallback and stream behavior.                                       |
| Incident/AI          | Vitest with mocked Groq                           | Exact `>2x` boundary, zero/no/insufficient baseline, excluded failures, duplicate prevention, grounded queries, injected instructions, invalid model output.               |
| Quota/cache          | Integration and unit                              | 20 concurrent admissions, 21st denial, trailing-window boundary, restart persistence, retry/multi-call accounting, unavailable DB fails closed, revision/TTL invalidation. |

Isolated fixtures are permitted in test storage; never fabricate runtime monitoring. Mock Axios/httpbin and Groq calls; no paid or external network calls in CI. Freeze time/randomness where assertions require deterministic behavior. Guard test reset against nonlocal/non-test URLs and database identity. Never use Neon development/production as integration test target.

Coverage proposal: monitoring module >=90% statements/lines/functions and >=85% branches, subject to Phase 1 approval; no numeric PDF requirement. Assert failure/concurrency semantics rather than chasing coverage alone. Reports should include text, HTML, and CI-consumable LCOV if supported. No coverage percentage currently exists.

CI Phase11 will automate npm lockfile install, lint, strict typecheck, unit/integration/component tests, coverage artifacts, production builds; PostgreSQL service container with readiness wait and test-only connection. Local scripts now include `npm run check`, `npm test`, `npm run test:coverage`. No hosted pipeline exists yet. Add relevant tests during each implementation phase rather than deferring correctness until Phase11.

Manual deployment acceptance: real five-minute timestamps, persisted failures, browser live update/reconnect, actual retrieved chat facts, honest quota fallback, incident enrichment/fallback, secret absence, responsive keyboard flows. A controlled incident demonstration must use isolated test fixtures or clearly identified test infrastructure, not falsified production records. Record commands, dates, results, environment and limitations in [PROGRESS](PROGRESS.md) and [SUBMISSION](SUBMISSION.md).
