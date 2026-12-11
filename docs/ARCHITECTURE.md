# Architecture — Phase 1 selected design

Phases5/6 implemented: bounded history repository/routes provide snapshot list/count/statistics and safe detail reads; protected external trigger and internal cron share the durable monitoring service. Socket.IO publishes committed identifiers. React/TanStack Query consumes validated data through dashboard API helpers; overview/table/chart/inspector/realtime hook are separate modules. Recharts is lazy-loaded; native hash navigation, selects and modal avoid an extra routing/component framework. Reconnect and periodic reads recover missed notifications; current table rows change on explicit update when new results arrive. AI/incident behavior remains later phases.

Phases3/4 implementation: `src/lib/database.ts` owns bounded Prisma/pg connections. `src/modules/monitoring` separates payload generation, bounded HTTP, durable repository transactions, execution orchestration and cron lifecycle; CLI/bootstrap call the same service. Transaction-scoped advisory locks precede DB-clock reads, no network operation holds a transaction, and notification follows commit. External HTTP/socket transports and data UI remain future phases.

Workflow amendment DEC-010: containers are established before Phase3. Development API/web run as separate Compose services using the development image; Vite proxies to `http://api:3000` inside the network via server-only API_PROXY_TARGET. Only the API service receives root `.env`; frontend does not. Source-only read-only mounts preserve image-owned Linux dependencies. The production image remains a single Express process serving compiled frontend. Tools/test profiles are opt-in and do not provision a local development database in place of selected Neon.

Selected under delegated Phase 1 authority (DEC-007/008). Requirements: CORE-001–005, AI-001–009, PROJ-001–009. Feature modules are implemented in later phases. The final design section below supersedes initial proposal wording retained for context.

## Final repository and boundaries

Private npm workspaces: `apps/api` and `apps/web`. API source: `config`, `http`, `lib`, and feature `modules` as implemented. Web source: `components`, `lib`, and feature folders as implemented. No empty speculative module scaffolding. Shared DTO package only when actual cross-workspace contracts justify it. Root owns lockfile, TypeScript base, ESLint/Prettier/Vitest orchestration and server-only `.env`. API loads root environment independently of current working directory.

One same-origin Express service serves compiled frontend, REST and Socket.IO; Vite proxies `/api` and `/socket.io` locally. Four durable tables: monitoring run/result, incidents, physical AI attempts. Socket events are recoverable notifications, with refetch on reconnect; no outbox/event replay initially. Controllers validate/map transport; services own business logic; repositories handle persistence. Transactions never span remote HTTP. No exactly-once external HTTP guarantee. Database time, fixed transaction advisory locks, unique slots and fencing tokens coordinate work; see [DESIGN](DESIGN.md).

Prisma schema/migrations arrive in Phase 3, monitoring/scheduling in 4, history/statistics/socket in 5, dashboard in 6, AI gateway in 7, assistant in 8, incidents in 9, payload analysis in 10. Phase 2 implements a running shell and liveness only, not a working monitor. Free hosting remains a deployment gate.

One Express process will serve REST, Socket.IO, the compiled React app, and modular monitoring/AI/incident services. PostgreSQL is authoritative; Socket.IO and memory cache are not durable state. Development runs Vite separately through a proxy; production uses same-origin delivery. Only the HTTP/static shell is implemented in Phase 2.

```mermaid
flowchart LR
    Browser[React dashboard] --> HTTP[Express REST and static frontend]
    Browser <--> Socket[Socket.IO]
    External[External scheduler] --> Protected[Protected scheduling route]
    Internal[Local node-cron] --> Monitor[Monitoring service]
    Protected --> Monitor
    Monitor --> Httpbin[httpbin.org]
    Monitor --> DB[(Neon PostgreSQL)]
    Monitor --> Socket
    Monitor --> Incident[Incident service]
    Incident --> DB
    HTTP --> Query[History and statistics services]
    Query --> DB
    HTTP --> AI[AI orchestration and quota gateway]
    Incident --> AI
    AI --> DB
    AI --> Groq[Groq API]
```

Internal and external scheduling are mutually exclusive. Diagram arrows describe logical calls; durable result commit precedes events, and incident enrichment must not delay the monitoring HTTP response unnecessarily.

```mermaid
sequenceDiagram
    participant S as Scheduler
    participant M as Monitoring service
    participant D as PostgreSQL
    participant H as httpbin
    participant C as Dashboard
    S->>M: Authorized trigger
    M->>D: Atomically claim execution slot
    alt Claim succeeds
        M->>H: POST random JSON with timeout
        H-->>M: Response or transport failure
        M->>D: Persist measured result and finalize claim
        D-->>M: Commit
        M-->>C: Socket.IO notification
        C->>M: Refetch authoritative history/statistics
    else Duplicate or active execution
        M-->>S: Bounded duplicate/busy result
    end
```

Services: monitoring captures results; history/statistics query records; incidents detect deterministic anomalies and request optional enrichment; AI validates intents and calls approved queries via quota gateway. Controllers do not own business logic. React uses TanStack Query for server data and hooks for filters, selected JSON, navigation, and chat state.

Errors: centralized safe HTTP envelopes; structured redacted operational logs; provider failures degrade AI without stopping monitoring. Deployment: one multi-stage image on Render, external Neon and Groq, authenticated cron-job.org trigger. Free-host feasibility is unresolved; see [DEPLOYMENT](DEPLOYMENT.md). No outbox/event replay service initially; refetch repairs missed notifications. No exactly-once HTTP or event-delivery claim is made.
