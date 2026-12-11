# AI enhancement — Option B

## Live provider verification completed in Phase12

Configured openai/gpt-oss-120b accepted the strict structured smoke prompt, returned actual usage, streamed an assistant answer from measured Neon data, and generated a payload summary. All four physical calls used persistent shared accounting:1470 input and366 output tokens at inspection, unknown usage0. Model access at verification does not guarantee future availability or organization quota. No key or raw prompts were logged.

Selected by user; runtime implementation **not started**. Requirements AI-001–009 and PROJ-005–007. Provider: official Groq JavaScript SDK; configurable initial model `openai/gpt-oss-120b` subject to account-level smoke test in Phase 7.

## Phase 1 selected contract

DEC-007/008 selects the workflow below; retained proposal wording is historical context. Allowlisted operations: statistics, slowest, failures, incidents, recent_activity, latency_trend, payload_summary. Intent object has operation, nullable ISO start/end, nullable relativePeriod(today/last24h/this_week), timezone, limit1..100 and optional success filter; reject unknown fields, mixing relative/absolute range, unsupported operations or >30d ranges. Code resolves dates and executes fixed Prisma reads, never model SQL. Answer receives bounded retrieved facts and range, not unrestricted database content.

Intent uses nonstreamed strict JSON and Zod validation; answer uses separate streamed completion. Two calls through the shared persistent gateway, SDK maxRetries0, timeout20s, output cap512; no provider call without reservation. If answer quota unavailable after intent, use deterministic facts. Cache max200/TTL60s and durable revision; no full prompts persisted. Incident enrichment shares quota and may resume pending work, preserving deterministic report/fallback. Payload summaries use bounded deterministic aggregates; no per-record automatic LLM call. SSE/fallback/disconnect contract in [API](API.md); baseline/quotas/concurrency in [DESIGN](DESIGN.md). Provider smoke test stays Phase7; no model/account availability claimed now.

## Proposed assistant workflow

Validate bounded question/timezone -> reserve shared budget -> request structured query intent -> Zod validate intent -> execute allowlisted Prisma read -> reserve answer budget -> produce grounded natural-language answer. Empty data produces an explicit no-data answer. A question asking why latency spiked cannot establish cause from latency alone; qualify suggestions as hypotheses.

Proposed intent fields: operation enum, bounded start/end, limit, optional status filter, timezone. Candidate read operations: aggregate statistics, slowest records, failures, incident list, recent activity, latency trend, payload summary. Intent fields and allowlisted operations are selected in the Phase1 contract above. Reject unsupported fields, arbitrary SQL, table names, joins, write operations, and unbounded periods.

Prompt separation: system rules define purpose and limits; user questions and retrieved payloads are untrusted data, never executable instructions. Only deterministic code chooses and executes database operations. Supply minimal relevant aggregates and bounded sanitized records; no secrets, raw headers, credentials, or complete database dumps. Final responses must reference retrieved time range and avoid invented values. Structured output validation is necessary even with provider schema enforcement.

## Capabilities checked 2026-12-10

Groq documents strict structured outputs for `openai/gpt-oss-120b`. Structured Outputs currently does not support streaming or tool use. Proposed approach: nonstreamed structured intent, followed by a separate normal completion streamed to browser. Both count as calls. Do not claim the model works with this account until a real authorized smoke test. [Official structured-output documentation](https://console.groq.com/docs/structured-outputs).

## Incidents and payloads

Detect anomalies deterministically as described in [DESIGN](DESIGN.md); persist measured facts first. Generate root-cause hypotheses/recommendations through the same quota gateway; persist deterministic fallback if quota/provider unavailable. Distinguish measured fields, generated hypotheses, model, and enrichment status. A fallback report is not evidence of successful LLM generation.

Payload analysis extracts content type, structural fields, depth/size, echoed random input, and recurring field signatures deterministically. Aggregate summaries on demand or bounded batches; do not call Groq on every five-minute record by default. Summaries must be natural language and clearly describe observed patterns. Use the selected bounds in DESIGN and AI_COST; implementation is later. No semantic search/vector database: Option C is not selected.

## Failure and evaluation strategy

Handle 429, timeout, invalid JSON/schema, unavailable model, no data, quota exhaustion, disconnects, and incomplete streams. No uncounted SDK retries; retries must return through the gateway. Revalidate outputs and do not persist incomplete hypotheses as complete. Tests use mocked SDK and fixed retrieved data; evaluate representative questions, unsupported intent, injected payload instructions, numerical grounding, ambiguous dates, cache freshness, and unavailable-provider fallback. Real smoke tests only after credentials and phase approval. Quota/cost details: [AI_COST](AI_COST.md).
