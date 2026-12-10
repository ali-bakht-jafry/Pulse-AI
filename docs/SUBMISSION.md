# Final submission checklist

Status: **Not ready**. Foundation/container runtime and Neon connectivity are verified; complete application, hosted CI and deployment evidence remain pending. Requirements in [REQUIREMENTS](REQUIREMENTS.md); actual results in [PROGRESS](PROGRESS.md). Check final acceptance items only after their full verification.

- [ ] CORE-001–005: real five-minute random JSON requests, persisted results, historical REST, live broadcasts.
- [ ] UI-001–004: response table, live updates, state management, responsive and error/loading behavior.
- [ ] AI-001: natural-language queries execute bounded actual reads and generate grounded answers.
- [ ] AI-002/003: >2x baseline anomalies generate persistent incident reports and dedicated Incidents tab.
- [ ] AI-004: payload extraction, categories, patterns and useful natural-language summaries.
- [ ] AI-005–009: preflight token control, cache freshness, persistent 20/hour quota including retries, provider fallback, displayed equivalent costs and detailed analysis, streaming UX.
- [ ] TEST-001–003: real CI lint/tests/coverage run, identified core components, comprehensive selected-component tests.
- [ ] DEPLOY-001/002: publicly accessible free application, verified environment/deployment guide, actual timing observations and documented hosting limitations.
- [ ] DOC-001/002: reproducible README, architecture/technology reasoning, assumptions, future improvements, testing strategy, actual Prisma/database schema.
- [ ] PROJ-001–010: selected stack, isolation, concurrency, security, Docker/Compose, provider eligibility/policies and approved delivery workflow.
- [ ] Fresh local setup and Docker instructions reproduced; migration process safe and documented.
- [ ] GitHub repository contains required sources/migrations/lockfiles and no secrets, node_modules, generated reports or unwanted local artifacts.
- [ ] Security review completed: backend-only keys, public/AI rate limits, protected trigger, bounded input/output, prompt/SQL injection boundaries, redacted logs.
- [ ] Real application URL, commit/version, verification date/window, coverage, hosted CI status and known gaps recorded.
- [ ] README planned/completed wording reconciled; no fake URLs, seed monitoring or invented passing results.
- [ ] Repository public or authorized evaluator access confirmed; visibility changes require approval.
- [ ] Final technical explanation prepared: design trade-offs, incident baseline, query grounding, quotas, cache freshness, scheduling and capacity limits.

Submission source discrepancy: p1 specifies GitHub only, p7 says GitHub/GitLab. Use selected GitHub to satisfy both. Recipients named in PDF: Zaryab Ahmad and Usama Riasat. Email addresses are absent; user must supply recipient details only when sending/sharing is explicitly authorized. Do not send messages, commit, push, deploy, or change visibility automatically. Known limitations must be disclosed rather than checking unmet acceptance criteria.
