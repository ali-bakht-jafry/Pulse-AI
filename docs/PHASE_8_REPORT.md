# Phase 8: grounded assistant

Implemented structured intent validation, bounded allowlisted database retrieval, explicit time zones and resolved ranges, real SSE answer streaming, cancellation and deterministic measured-data fallback. No arbitrary SQL or response bodies enter the assistant prompt. Numeric output validation is a partial grounding check, not proof of semantic correctness; the source facts are always available.

Repeated questions reuse a revision-aware cache without new intent calls. All actual provider attempts use the shared durable gateway. Quota exhaustion between intent and answer returns facts without an extra call. Ambiguous weekday ranges request clarification. Unknown/invalid operations and unsafe output fall back safely.

Verification: full container check passed lint, formatting, strict types, unit/UI coverage and production builds. Isolated PostgreSQL suite passed 37 tests, including five assistant integration scenarios. Real Docker development browser submission returned measured facts; desktop/tablet/mobile overflow and automated axe checks passed. Groq key remains absent, so live provider/model availability and live provider SSE have not been verified. Mocked provider streams and the real HTTP SSE transport were tested separately.

No schema change, credentials or fabricated development data. Phase 9 adds incidents; Phase 10 adds payload features to the assistant operation.
