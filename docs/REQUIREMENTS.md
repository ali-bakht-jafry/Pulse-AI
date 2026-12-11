# Requirements and traceability

## Final acceptance status

Implementation through Phase12 and public deployment evidence are recorded in [FINAL_REPORT](FINAL_REPORT.md). CORE/UI/AI/test/documentation implementations are verified; DEPLOY-001 public URL and DEPLOY-002 runbook are delivered. PROJ-001 production database separation and PROJ-009 long-term free-tier capacity/continuous scheduling are not fully verified. SUB-001 evaluator access and actual submission remain account-side actions; no submission was sent. Do not interpret earlier planned-phase wording as a missing implementation or this report as unconditional acceptance.

Source: [assessment PDF](../Full%20Stack%20Engineer%20Take%20Home%20Test.pdf), all seven pages read. [Master prompt](../Master_prompt.txt) adds user constraints. Core monitoring and AI implementations through Phase10 are verified locally with mocked provider tests and measured-data fallbacks. Live Groq structured output, assistant SSE and payload summaries passed in Phase12; hosted CI and hardening evidence are recorded in PROGRESS. Foundation/container components of project requirements are partially implemented; actual evidence is in [PROGRESS](PROGRESS.md). Documentation alone does not satisfy runtime acceptance.

Priority M = mandatory assessment; B = selected Option B (optional in the PDF, committed by project scope); P = additional project requirement; Plus = assessment preference. Owner is the planned implementation phase. Options A and C are not selected.

| ID         | Priority/source | Requirement and acceptance evidence                                                                                                                                                 | Phase    |
| ---------- | --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| CORE-001   | M, p2           | Observe HTTP calls to httpbin.org/anything every five minutes under documented operating conditions.                                                                                | 4,13     |
| CORE-002   | M, p2           | Each call sends freshly generated random JSON; test generation and transmission.                                                                                                    | 4        |
| CORE-003   | M, p2           | Persist returned response data; verify retrieval after process restart.                                                                                                             | 3,4      |
| CORE-004   | M, p2           | Connected clients receive new data; verify after successful persistence.                                                                                                            | 5,6      |
| CORE-005   | M, p2           | REST API returns historical persisted records.                                                                                                                                      | 5        |
| UI-001     | M, p2           | Dashboard renders response records in a table.                                                                                                                                      | 6        |
| UI-002     | M, p2           | New records appear without manual page reload.                                                                                                                                      | 6        |
| UI-003     | M, p6           | Appropriate state management separates server and local state.                                                                                                                      | 6        |
| UI-004     | Plus, p2/6      | Responsive layout; loading/error states; basic component tests.                                                                                                                     | 6,11     |
| TEST-001   | M, p2           | CI executes test suite and lint checks; successful hosted run recorded.                                                                                                             | 11       |
| TEST-002   | M, p2           | CI generates actual coverage reports/artifacts.                                                                                                                                     | 11       |
| TEST-003   | M, p2/7         | Identify core components with rationale; comprehensive tests for one component. Monitoring engine selected.                                                                         | 4,11     |
| AI-001     | B, p3           | Chat derives appropriate database queries from questions and conversational answers from retrieved facts.                                                                           | 8        |
| AI-002     | B, p4           | Latency strictly greater than 2x average triggers automatic report containing timestamp, severity, endpoint, potential causes, actionable recommendations.                          | 9        |
| AI-003     | B, p4           | Persist incident reports and display a dedicated Incidents tab.                                                                                                                     | 9        |
| AI-004     | B, p4           | Analyze payloads, categorize/extract information, identify patterns, generate natural-language summaries.                                                                           | 10       |
| AI-005     | B, p4           | Count/estimate tokens before every provider call; document conservative estimation limitations.                                                                                     | 7        |
| AI-006     | B, p4           | Cache frequent queries/responses; demonstrate freshness and hits.                                                                                                                   | 7,8      |
| AI-007     | B, p4           | Maximum 20 provider calls per hour; quota exhausted returns a useful fallback.                                                                                                      | 7        |
| AI-008     | B, p4           | Show cost estimates in dashboard and document detailed cost analysis.                                                                                                               | 7,10     |
| AI-009     | Plus, p4        | Graceful provider errors, good prompts, streaming UX, token tracking.                                                                                                               | 7,8      |
| DEPLOY-001 | M, p6/7         | Public solution deployed on free platform; actual URL verified.                                                                                                                     | 13       |
| DEPLOY-002 | M, p6           | Document environment configuration and reproducible deployment process.                                                                                                             | 2,13     |
| DOC-001    | M, p7           | Source repository with required README: setup, architecture, technology reasoning, assumptions, future improvements, testing strategy/core component.                               | 14       |
| DOC-002    | M, p7           | Supply actual database schema where applicable.                                                                                                                                     | 3,14     |
| SUB-001    | M, p1/7         | Submit repository URL; use GitHub to satisfy stricter p1 wording; public or evaluator access if private.                                                                            | 14       |
| PROJ-001   | P, master 4/5   | Preserve selected stack; modular monolith; separate development/production databases; Docker-isolated tests.                                                                        | 1–3,12   |
| PROJ-002   | P, master 5/6   | Exclusive scheduler modes share service; authenticated external endpoint, persistent idempotency/overlap protection; persist before broadcast.                                      | 4,5      |
| PROJ-003   | P, master 6     | Record timestamps, latency, status, bodies, payloads, errors; handle timeout/non-2xx; history supports pagination/filter/sort/detail/statistics.                                    | 4–6      |
| PROJ-004   | P, master 6     | Dashboard metrics, latency chart, JSON inspector, connection state; reconnect refetches authoritative data.                                                                         | 5,6      |
| PROJ-005   | P, master 7     | Safe validated read-only AI intent; no arbitrary SQL; separate facts/hypotheses; deterministic incident fallback.                                                                   | 7–10     |
| PROJ-006   | P, master 7     | Atomic persistent quota across restarts/concurrency includes retries/all AI; usage/cache/failure/model metrics and fresh cache.                                                     | 7        |
| PROJ-007   | P, master 8     | Validate/limit inputs and outputs, protect privileged routes, rate-limit public/AI routes, headers, secrets redaction, prompt-injection defenses.                                   | 2–10     |
| PROJ-008   | P, master 4/12  | Multi-stage Docker/Compose, optional local PostgreSQL, GitHub Actions/CD with approval.                                                                                             | 2A,11-13 |
| PROJ-009   | P, master 4/5   | Zero monetary cost/no payment card; verify policies, capacity, actual scheduling; no artificial keep-alive.                                                                         | 1,13     |
| PROJ-010   | P, master 10–17 | Maintain documentation, explicit phase approvals, evidence-based claims; routine verified commit/push after GitHub connection under latest user authorization; deployment separate. | All      |

## Evaluation and submission

Evaluation: functional execution, readable code, engineering thought process and decisions. Pragmatic assumptions and shortcuts must be documented. PDF estimates: core 4–6 hours, optional AI 2–4 hours; these are assessment estimates, not a commitment for this expanded project.

Page 1 says GitHub only; page 7 permits GitHub/GitLab. GitHub already selected by the user satisfies both. Submission recipients are Zaryab Ahmad and Usama Riasat; the PDF does not provide their email addresses. Do not invent addresses or send anything without authorization.

## Open assumptions

HTTP POST, UTC/timezone rules, success definition, incident baseline/sample policy, retention and query limits were selected under delegated Phase1 authority in DEC-008 and DESIGN. Phase3 will implement the reviewed migration strategy; cloud feasibility remains a deployment gate. Failure recording, Docker, persistence of quotas, and detailed dashboard metrics come from the master prompt, not the PDF's minimum core. Token estimation is allowed by the master prompt; document it honestly against the PDF's token-counting wording.
