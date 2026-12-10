# Engineering rules

Latest workflow override (DEC-010): container-first from Phase2A onward; use Docker development/check/test flows before feature work, with Phase12 reserved for hardening/review. Once GitHub is connected and target known, commit/push verified phase or substantial-step changes under standing user authorization. This supersedes earlier prohibitions on automatic routine commits/pushes; it does not authorize deployment, force-push, unrelated changes, history rewrite or visibility changes. Before publication inspect exact staged paths/diff and exclude `.env`, keys, dependencies/builds/reports; do not use blanket staging without review.

Approved constraints derive from [master prompt](../Master_prompt.txt) and later user instructions. DEC-008 selected the Phase1 design under delegated authority; unapproved deviations remain proposals. See [AGENTS](../AGENTS.md) for session/approval workflow.

Latest user instruction delegates Phase1 design choices and automatic local Phase2 setup until user input is needed; DEC-007/008 record this authority. Do not ask again for already-authorized Phase2 work. Future feature/cloud/publication boundaries remain scoped. Node ESM, exact package pins, TypeScript strict/noUncheckedIndexedAccess/exactOptionalPropertyTypes, src-adjacent behavioral tests, and root ESLint/Prettier configurations are now established.

- Strict TypeScript; clear names and focused functions. Exact lint/format rules and repository layout in Phase 2. Prefer simple modules over generic frameworks.
- Controllers parse/validate and map HTTP; services own domain logic; repositories own database IO. AI orchestrators cannot execute arbitrary SQL. Use one shared monitoring workflow.
- Commit database results before socket publication. Treat event delivery as recoverable notifications; refetch authoritative state. Bound transactions, network time, payload size, queries, and caches.
- Generate each external monitoring payload freshly. Never add fake monitoring to real storage or confuse test fixtures with measured results.
- Add appropriate behavioral tests with each phase; mock HTTP/Groq; isolate database writes. Never label unexecuted checks passing. See [TESTING](TESTING.md).
- Document actual state, evidence and traceability. Update progress/changelog after every approved phase and append significant decisions with approval status. Avoid duplicate detailed definitions across files.
- Use compatible stable pinned dependencies/lockfile; inspect versions, peer dependencies, licensing/security concerns. No major stack changes, Redis/vector DB/LangChain/LangGraph, or Nginx without approved justification.
- Ignore local secrets/builds/dependencies; never commit/push automatically, force-push, rewrite history, change visibility, or erase existing user changes. Suggest meaningful small commits. Git initialization belongs to Phase 2.
- Never activate billing, enter a payment card, buy resources, or deploy without explicit authorization. Phase approval is scoped; one phase cannot authorize the next. Significant deviations require renewed approval.
- Secret files stay local/ignored; no full secrets in logs, completion reports, tests, prompts, client bundles, or Docker layers. Validate boundaries, sanitize errors, secure public/AI/operational endpoints. See [SECURITY](SECURITY.md).
- Do not execute destructive migrations/test resets against development or production without explicit scope and safety checks. Test resets require verified isolated identity.

Phase reports include implementation summary, all changed files, decisions, actual verification commands/results (including not-applicable checks), requirements, known issues, documentation changes, suggested commit, and a next-phase approval request.
