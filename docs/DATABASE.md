# Database — Phase3 implemented schema

Phase3 implementation: paired Prisma7.10.1 client/CLI/adapter-pg and pg8.23.1. Reviewed migration `202612110001_initial_schema` applied to disposable test PostgreSQL and supplied development Neon after fresh empty-schema inspection. Prisma pooled runtime reads and actual `/api/ready` checks passed. No fixtures inserted into Neon; no reset/destructive migrations. Production branch remains Phase13.

Source of implemented truth: `apps/api/prisma/schema.prisma` and its versioned migration SQL, including explicit CHECK constraints not representable in Prisma schema. Generated client lives in image `src/generated/prisma`; granular readonly source mounts leave that generated directory visible. No host-native generated files are copied to Linux. Generation and schema changes are build/explicit operational steps, never automatic startup migration.

`database-tools` Compose profile receives runtime `.env` for explicit migration/status operations; `integration` service receives only dedicated test URL/mode, not Neon credentials. Test runner verifies allowed local hostname, exact test database/role and actual server identity before CRUD cleanup. `/api/health` remains process-only; `/api/ready` executes a bounded real database query and returns safe503 on failure. Pool max3,5s connect timeout and10s query/statement limits.

Neon PostgreSQL and Prisma schema/migrations implemented in Phase3. CORE-003/005, AI-003/007, PROJ-001–006. The table and diagram summarize the implementation; source schema/migration are authoritative. Design selected under DEC-007/008.

## Final schema decisions

Four tables: MonitoringRun, MonitoringRecord, Incident and AiCall. Fixed PostgreSQL transaction advisory locks coordinate claims/budget without an extra lock table; process-local cache counters are labeled rather than falsely durable.

UUID keys; UTC `timestamptz(3)` dates. Enums: run running/completed/uncertain; severity warning/critical; enrichment pending/completed/fallback; AI call reserved/succeeded/failed/uncertain with purpose intent/answer/incident/payload. Add run completedAt, record contentType/bodyKind/bodyTruncated, incident updatedAt for revision, AiCall completion cap and actual token fields. Equivalent cost nullable numeric(18,8). No full prompts/chat storage. JSON wrapper preserves distinction between legitimate JSON null, missing body and bounded text.

Unique slotStart and record runId and incident recordId; restrictive FK deletion. CHECK constraints: finite nonnegative latency/size/tokens; nullable HTTP status100..599; success iff2xx. Index record(requestedAt,id), (endpoint,success,requestedAt), incident(detectedAt,id), AiCall(reservedAt). Advisory-lock transactions use read committed with checks after lock; no network IO while locked. Fixed parameterized Prisma raw SQL only for locks/time/checks; never user-generated SQL. No automatic deletion approved.

Prisma7.10.1 CLI/client/adapter-pg paired. Runtime pooled DATABASE_URL; Prisma config direct migration DIRECT_URL for same branch. Root env loaded explicitly. Generate client in Linux in Phase3; finalize writable build/generated-output handling around readonly development source mounts before integration. No generation/migration/reset on ordinary startup. Isolated test PostgreSQL17 with database identity guard; optional local reviewer DB later. Docker and pooled/direct connectivity are verified; actual Prisma/client/schema integration remains Phase3. Read-only readiness inspection on2026-12-11 found0 public base tables; recheck before applying migrations.

| Selected table   | Columns / relationships                                                                                                                                                                                                                                                                              |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| MonitoringRun    | `id uuid PK`, `slotStart timestamptz UNIQUE`, `state text`, `leaseToken uuid`, `leaseExpiresAt timestamptz`, `createdAt/updatedAt timestamptz`. Durable scheduling claim with the enums/constraints above.                                                                                           |
| MonitoringRecord | `id uuid PK`, `runId uuid UNIQUE FK`, `requestedAt timestamptz`, `endpoint text`, `method text`, `latencyMs double precision`, `statusCode integer NULL`, `success boolean`, `requestPayload jsonb`, `responseBody jsonb NULL`, `errorCode/errorMessage text NULL`, `responseBytes integer NULL`.    |
| Incident         | `id uuid PK`, `recordId uuid UNIQUE FK`, `detectedAt timestamptz`, `severity text`, `baselineMs/observedMs double precision`, `baselineSamples integer`, `baselineStart/baselineEnd timestamptz`, `description text`, `hypotheses/recommendations jsonb`, `enrichmentState text`, `model text NULL`. |
| AiCall           | `id uuid PK`, `reservedAt timestamptz`, `purpose/model/state text`, `estimatedInputTokens integer`, `inputTokens/outputTokens integer NULL`, `estimatedEquivalentCost numeric NULL`, `errorCode text NULL`, `completedAt timestamptz NULL`. Each physical attempt has one reservation.               |

```mermaid
erDiagram
    MonitoringRun ||--o| MonitoringRecord : produces
    MonitoringRecord ||--o| Incident : triggers
    MonitoringRun {
        uuid id PK
        timestamptz slotStart UK
        timestamptz leaseExpiresAt
    }
    MonitoringRecord {
        uuid id PK
        uuid runId FK
        jsonb requestPayload
        jsonb responseBody
    }
    Incident {
        uuid id PK
        uuid recordId FK
        float baselineMs
        float observedMs
    }
    AiCall {
        uuid id PK
        timestamptz reservedAt
        string state
    }
```

Cache counters are process-local; provider attempts, usage and quota state persist in AiCall.

Selected indexes: records `(requestedAt,id)`, `(endpoint,requestedAt)`, incidents `(detectedAt,id)`, AiCall `reservedAt`, active lease expiry if needed. Add JSONB indexes only for actual query patterns. Checks: nonnegative latency/size/token counts; valid nullable HTTP status range; success/failure consistency; unique run slot and incident record. Enum/check representation and restrictive foreign keys are selected above.

Store arbitrary JSON directly; preserve non-JSON bodies via a bounded documented JSON wrapper containing text/content type. Do not reinterpret failure bodies as successful JSON. Precision/unit conventions and truncation indicators must be explicit.

Runtime pooled `DATABASE_URL`; direct migration `DIRECT_URL` for the same branch via Prisma7 config. TLS retained. Separate Neon development/production branches or projects; isolated Docker PostgreSQL for tests, optional local reviewer database. Tests must validate database identity before destructive reset. Migration deployment is explicit, never an uncontrolled app-start reset. Review destructive migrations and require authorization.

Retention: no automatic deletion approved. Review payload sizes, query indexes, privacy and actual Neon storage/compute before deployment. Preserve quota entries for the entire enforcement window even during cleanup. See [DEPLOYMENT](DEPLOYMENT.md) for capacity risk.
