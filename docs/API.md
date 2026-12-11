# API contracts — Phase 1 selected design

## Payload analysis implemented

GET `/api/payloads` accepts from/to (maximum30 days) and returns deterministic latest100 response structure patterns with full matching count and explicit unknown/truncated indicators. POST `/api/ai/payload-summary` accepts the same range in JSON, produces a schema-validated optional AI summary or useful measured-data fallback, and uses the shared quota/cache. Neither endpoint returns raw body values.

## Implemented Phase 9 incidents

`GET /api/incidents` accepts from/to (up to 30 days), severity warning/critical, page/pageSize (max100). Results include saved baseline evidence and explicitly unconfirmed guidance. `GET /api/incidents/:id` returns the stored report or404. Socket events `incident:created` and `incident:updated` carry only the incident UUID after persistence.

## Implemented Phase 8 assistant

`POST /api/ai/chat` accepts `{question, timezone}`; question is 1-2000 characters and time zone is an IANA name. Returns SSE context/delta/complete events; deltas are provisional until complete. Invalid/ambiguous ranges return 400, unavailable DB returns 503 and busy/rate limited requests return 429. Client disconnect aborts upstream. Complete includes mode, reason, measured facts, resolved range and call IDs. Missing provider/quota/invalid output returns deterministic facts.

Phase7 implements GET `/api/ai/usage`: trailing-hour used/remaining/limit, actual known token totals, unknown-usage count, equivalent paid estimate (not billing), per-state/purpose counts, configured-model/provider flag and process-local cache metrics. No query overrides; safe503 on unavailable accounting. AI credentials never appear in this response. Assistant/incident/payload routes are implemented in their next authorized phases.

## Phase5 implemented transport

GET `/api/records`, GET `/api/records/:id`, GET `/api/statistics` and POST `/api/monitor/trigger` are implemented. Record lists exclude payloads; detail includes the bounded stored body and safe error. Query validation rejects unknown fields, invalid UUID/date/sort/page values and ranges over30 days. Default range is trailing24h; bounds are inclusive `from`, exclusive `to`. Lists default20, cap100 and sort with an ID tie-breaker; null status sorts last. Responses have `Cache-Control: no-store` and existing request IDs/error envelopes.

Statistics return total/successful/failed/responses, nullable successRate (percentage), averageLatencyMs/maximumLatencyMs over HTTP responses including non2xx, lastRequestedAt and actual trend buckets. Transport-only/missing latency is not zero. Optional `bucketMinutes` accepts5/15/60/360/1440; automatic selection caps288 epoch-aligned UTC buckets. `meta` contains actual from/to/bucketMinutes/timezone. Totals/trend/latest and list/count use repeatable-read snapshots.

Trigger is external-mode-only, constant-time hashed Bearer comparison, at most10 requests/min/IP in addition to the public120/min bound. No caller body/query overrides accepted. It awaits the shared durable service:200 completed/duplicate with runId and recordId when available,409 busy,503 uncertain/stale/unavailable,401 invalid auth; internal mode404. No migration/schema change or public manual UI trigger.

Socket.IO emits `monitoring:created {id, requestedAt}` only after commit and a successful DB read. Same-origin browser handshake, no arbitrary CORS,1KiB client message cap; application writes disconnect the client. Reconnect must refetch authoritative data; no event replay or multi-process broker claim. The private standalone CLI is a separate process and does not broadcast to the API's local sockets; periodic client refetch covers missed notifications. Future incident/AI routes remain404. Earlier sections below retain the design history.

Phase4 implements the shared monitoring service, durable claims, internal cron and private `monitor:once` CLI. It adds no public collection/history/socket route. External mode has no internal timer; authenticated trigger transport and actual Socket.IO notification are Phase5. A committed monitoring attempt includes upstream failures, distinct from HTTP success.

Phase3 implemented addition: GET `/api/ready` returns200 `{data:{status:"ready"}}` only after real bounded Prisma DB query; unconfigured/unavailable DB returns503 DATABASE_UNAVAILABLE with safe request ID. Liveness remains independent. Historical/history/statistics/socket/assistant routes remain future phases.

Selected under delegated design authority. CORE-005, AI-001/003/008, PROJ-002–007. Final contract below supersedes retained initial proposals. Phase2 implements only health and HTTP infrastructure; all feature routes remain future work. Same-origin production; Vite proxy locally.

## Final transport contract

- Success JSON `{data,meta?}`; error `{error:{code,message,requestId}}`; generated UUID `X-Request-Id`, never echo unchecked client IDs. Phase2 health `GET /api/health` => `{data:{status:"ok",service:"pulseai-api"}}` proves process liveness only. DB readiness arrives with DB integration. Unknown route404 NOT_FOUND; invalid JSON400 INVALID_JSON; >16KiB413 PAYLOAD_TOO_LARGE; unexpected error500 INTERNAL_ERROR with no raw values.
- Records DTO: id,requestedAt,endpoint,method,latencyMs,statusCode,success,responseBytes,bodyTruncated; detail adds requestPayload,bodyKind,responseBody,errorCode/errorMessage. Page1/size20 defaults, size<=100, timestamp/latency/status sorts plus ID tie-breaker, dates UTC `[from,to)`, max30d. Statistics counts/rates and nullable mean plus max288 trend buckets. No results => null mean/rate. Incident DTO facts separate from hypotheses/recommendations/enrichment state.
- Trigger `POST /api/monitor/trigger`: external mode only, auth Bearer secret, no user slot override; current DB slot. 200 `{data:{outcome:"completed"|"duplicate",runId}}` for durable completed work,409 active lease,401 auth,503 DB unavailable or uncertain state. Persisted upstream HTTP/network failure is still a completed monitoring execution. No premature success acknowledgment. No public manual trigger.
- Chat `POST /api/ai/chat` accepts question1..2000 chars, optional valid IANA timezone. SSE events context(resolved range/mode), delta(text), complete(usage/answer metadata), error(safe code/message); JSON errors before stream starts. After streaming starts, error event then end; no fake complete. Quota/provider fallback uses context/complete with mode=fallback and actual retrieved facts where possible. Disconnect aborts provider request, never refunds quota or stores partial answer as complete.
- Socket.IO events selected: monitoring:created `{id,requestedAt}`, incident:created `{id,recordId}`, incident:updated `{id}`. Emit only after commit; invalidate queries; reconnect refetches records/statistics/incidents/usage. Socket writes prohibited. Payload summaries initially integrated into detail/overview, not extra CRUD. Other routes below remain404 until their implementation phase.

| Method / path               | Input                                                              | Output / expected status                           | Protection                              |
| --------------------------- | ------------------------------------------------------------------ | -------------------------------------------------- | --------------------------------------- |
| GET `/api/health`           | None                                                               | 200 liveness; no credentials/internal diagnostics  | Public, bounded                         |
| GET `/api/ready`            | None                                                               | 200 ready, 503 unavailable; DB check with timeout  | Minimal output; deployment use          |
| GET `/api/records`          | `page`, `pageSize`, `from`, `to`, `success`, `sortBy`, `sortOrder` | 200 bounded records + pagination                   | Public read rate limit                  |
| GET `/api/records/:id`      | UUID                                                               | 200 bounded detail, 404 missing                    | Public read rate limit                  |
| GET `/api/statistics`       | `from`, `to`, time bucket                                          | 200 counts/rate/latency/trend                      | Bounded ranges                          |
| POST `/api/monitor/trigger` | Auth header; slot derived server-side                              | 200 completed/duplicate, 409 busy, 503 unavailable | Scheduler secret, external mode only    |
| GET `/api/incidents`        | Pagination/time/severity                                           | 200 incidents                                      | Public read rate limit                  |
| POST `/api/ai/chat`         | `{question, timezone?}`                                            | 200 answer stream or structured fallback           | Body limit, abuse control, global quota |
| GET `/api/ai/usage`         | Bounded usage range                                                | 200 calls/tokens/cache/estimated cost              | Aggregates only                         |

Health/readiness are separated for operational meaning, not a monitoring keep-alive. No public manual trigger, settings mutations, or unrestricted SQL endpoint proposed. Payload insight placement (record detail versus dedicated endpoint) must be decided from actual frontend needs.

Pagination proposal: default page 1, pageSize 20, maximum 100; allowlisted sorting with UUID tie-breaker, default newest first. UTC ISO-8601 filters with inclusive lower/exclusive upper bound. Trend bucket/range caps and definitions of success/averages await approval. Summary lists exclude full bodies; details include bounded JSON. Validate all query/path/body values with Zod; reject unknown unsupported operations.

Example proposed request: `GET /api/records?page=1&pageSize=20&sortBy=requestedAt&sortOrder=desc`.

Illustrative empty response (contract example, not a real monitoring result):

```json
{ "data": [], "meta": { "page": 1, "pageSize": 20, "total": 0 } }
```

Proposed JSON error envelope:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request",
    "requestId": "example-request-id"
  }
}
```

Expected generic errors: 400 validation, 401 missing/invalid scheduler auth, 404 missing resource, 409 run conflict, 413 oversized request, 429 public/AI request throttling, 500 safe unexpected error, 503 unavailable dependency. Quota fallback may be a successful response explicitly marked `fallback`; transport status must be finalized. Never return raw stack traces or secrets.

Scheduler selected contract: `Authorization: Bearer <SCHEDULER_SECRET>`, no URL query secret. Duplicate slot returns existing completion metadata only, not another outbound request. Reject malformed claims and handle active leases safely. AI SSE framing, mid-stream errors, final usage, client disconnect and fallback types are selected in the Final transport contract above; streaming is backend-to-browser, independent of Socket.IO updates. These routes/features are not implemented yet.

Socket.IO proposed events: `monitoring:created {id, requestedAt}`, `incident:created {id, recordId}`, `incident:updated {id}` after database commit. These invalidate matching queries. Reconnect refetches authoritative records/statistics/incidents/usage; no guaranteed event replay. Server must not accept monitoring writes from socket clients.
