# Service and workflow design — Phase 1 selected design

Selected under delegated design authority (DEC-007/008). Sources: PROJ-002–007; AI-001–009. See [architecture](ARCHITECTURE.md), [database](DATABASE.md), [API](API.md). Final contract below supersedes retained Phase 0 proposal wording.

## Final implementation contract

- Monitor: fixed HTTPS POST to httpbin, random JSON <=8KiB, 10-second timeout, response <=256KiB, no redirects or automatic retries. UTC timestamps, monotonic milliseconds, success only for 2xx. Persist non-2xx/network failures and safe size/error indicators; never log raw bodies. JSON wrapper distinguishes JSON/text/missing bodies.
- Claims: PostgreSQL time defines five-minute slot. Short transaction obtains fixed monitor advisory lock, checks live run, inserts unique slot and 60-second lease/token; commit before HTTP. Duplicate/expired/uncertain slot never replays. Conditional finalize by ID/token/state commits result atomically; event only after commit. Mark expired run uncertain, do not invent a response. Never backfill a missed slot automatically; next slot may start after expired lease. Absolute external no-overlap across arbitrarily paused processes is impossible; finite timeout/lease/fencing limit risk and prevent stale persistence.
- Incidents: prior24h successful same-endpoint records, current excluded, minimum12 samples and positive mean. Strict >2x warning, >=4x critical, exactly2x normal. Exclude transport and non-2xx failures from baseline; no extra failure incident types. One incident per record; immutable facts, enrichment pending/completed/fallback. No acknowledge/resolve UI. Persist deterministic report before optional enrichment; resume pending within shared quota after restart.
- Time: UTC database/API ISO timestamps. Browser sends IANA timezone for relative dates, default explicitly labeled UTC. Resolve dates deterministically, clarify ambiguous dates. Max range30d, max100 records, max288 trend buckets. Totals count all attempts; dashboard mean covers HTTP responses (2xx/non-2xx), excludes transport failures; incident baseline successes only. No data => nullable means/rates, not fake zero latency.
- Quota: transaction advisory lock before count/insert in same transaction; count all reservations newer than DB now minus60min; cap20 or configured lower. Commit before SDK network. SDK retries disabled; every retry gets new reservation. Unknown/failed/reserved calls count, no refund. DB unavailable means no LLM call. Timeout20s, completion cap512, one process-local assistant inflight. Never hold lock during LLM call.
- Cache: node-cache max200 entries, TTL60s, bounded values; key validated normalized intent/range/timezone/model/prompt-version plus durable latest-record/incident revision. New committed data invalidates local entries; revision check prevents stale answers across restarts/processes. Cache counters labeled since-process-start, provider usage/quota durable.
- API: 16KiB JSON limit, 2,000-character question cap, 120 read requests/min/IP, AI5/min/IP plus one process-local inflight. Health exempt; no proxy trust until deployment topology verified. Process-local limits supplement persistent global quota. Zod validation, safe errors, Helmet headers, no public writes/manual trigger.
- No automatic retention deletion initially; review measured storage/compute before deployment. No paid workaround, cadence reduction, arbitrary monitored URL, settings CRUD, Redis or event infrastructure added. See deployment gate in [DEPLOYMENT](DEPLOYMENT.md).

| Module           | Responsibility / proposed interface                                                                             |
| ---------------- | --------------------------------------------------------------------------------------------------------------- |
| Monitoring       | `executeMonitoring(trigger, slot)` generates payload, claims slot, measures HTTP, persists, publishes.          |
| Scheduling       | Exactly one active mode calls monitoring; authenticates external triggers and validates configuration.          |
| History          | `listRecords(filters)` / `getRecord(id)` / `getStatistics(range)` use bounded read operations.                  |
| Realtime         | Publishes committed IDs/records; clients refetch after reconnect.                                               |
| Incidents        | `detectIncident(record)` computes baseline; `enrichIncident(id)` obtains optional suggestions.                  |
| AI gateway       | `reserveAndCall(purpose, request)` reserves persistent budget before each physical attempt.                     |
| Assistant        | Validates intent, executes allowlisted query, generates grounded answer.                                        |
| Payload analysis | Deterministically extracts fields/content characteristics and aggregate patterns; summarizes on bounded demand. |

Error convention: stable safe HTTP codes/messages and generated request IDs; internal failures log redacted operational context. No raw Axios/Groq/Prisma errors to clients. Current hosting eligibility/capacity/policy risks remain gated in DEPLOYMENT.
