# AI cost controls — selected design, implementation pending

## Phase12 measured provider smoke

Four controlled physical calls (one structured smoke, assistant intent/answer, one payload summary) used1470 reported input and366 output tokens; hourly remaining16 at inspection and unknown usage0. These are actual returned tokens, not tokenizer estimates or billed charges. Shared gateway reservations, usage API and model availability were verified live. Counts are a dated snapshot and will change as the application is used.

Phase1 status: implementation design selected under DEC-007/008, runtime pending Phase7. The count-and-reserve mechanism is a fixed PostgreSQL transaction advisory lock with DB time, not a lock table. Trailing60min attempts include failed/unknown/reserved calls; no refunds; all SDK retries disabled unless separately reserved. Cache TTL60s/max200 with durable revision; process cache counters labeled since startup. Conservative token preflight and actual returned usage remain distinct. No paid billing is authorized. Later proposal wording below is superseded by these choices.

Phase7 persistent accounting is implemented and tested. A live provider smoke remains pending the key; no measured real provider usage or billing is claimed. See PHASE_7_REPORT for current evidence. AI-005–009, PROJ-006. All changing provider facts below were checked 2026-12-10 and must be rechecked in Phase 7/13.

Groq's published Free limits for `openai/gpt-oss-120b` at inspection: 30 requests/minute, 1,000/day, 8,000 tokens/minute, 200,000 tokens/day. Limits apply at organization level and the actual account console/headers may differ. Our 20/hour ceiling does not prevent hitting token limits or another application's shared organization allowance. [Groq rate limits](https://console.groq.com/docs/rate-limits).

## Implemented Phase7 persistent quota

At most 20 physical attempts in any trailing 60 minutes across assistant intent/answer, incident enrichment, payload summaries, and retries. The configured limit may lower the cap, never raise it beyond 20. Serialize database count-and-reserve with a transaction-scoped shared lock before calling Groq; commit reservation before network IO. Use a fixed parameterized PostgreSQL transaction advisory lock, selected in Phase1.

Every attempt has a persisted AiCall reservation. Reserved, failed, timed-out, and uncertain attempts count until window expiry; conservatively do not refund on ambiguous errors. Crash recovery marks stale reservations uncertain rather than freeing quota. Denied requests never call the provider. Bound DB transactions and never hold locks during LLM execution. Disable hidden SDK retries or explicitly route every retry through reservation. Test simultaneous callers, restart, 60-minute boundary, multi-step operations, and all AI feature paths.

## Tokens, cache, usage

Preflight: conservative UTF-8 byte-based estimate of the entire serialized prompt plus framing margin; reserve bounded completion tokens. This is an estimate, not exact model-token counting. Verify margin against returned usage and document Unicode/serialization/reasoning overhead. If a compatible tokenizer is adopted, verify its model fidelity before describing counts as exact. Provider context/TPM/TPD failures still require graceful handling.

Track actual returned input/output and additional usage fields without treating missing usage as zero. Record purpose, model, status, attempts, duration, preflight estimate, actual tokens, cache hits/misses, and equivalent cost. No default retention of full questions/prompts. Cache policy proposed: TTL + bounded keys/value sizes; normalized validated intents and data revision in keys; invalidate on new committed monitoring/incidents. Never use process memory as quota authority. See [DESIGN](DESIGN.md).

## Estimated scenarios, not measured charges (rates refreshed2026-12-11)

Published model list at inspection: $0.33 input and $0.71 output per million tokens for gpt-oss-120b. Use as configurable **equivalent paid usage estimates**, not Free-plan bills. [Groq model list](https://console.groq.com/docs/models). Assumptions for illustration: 1,000 input and 300 output tokens per physical attempt, no cache, no extra reasoning tokens.

`equivalent USD = inputTokens / 1,000,000 * 0.33 + outputTokens / 1,000,000 * 0.71`

| Scenario                  | Physical attempts | Equivalent estimate |
| ------------------------- | ----------------- | ------------------- |
| One attempt               | 1                 | $0.000543           |
| Two-call assistant answer | 2                 | $0.001086           |
| Fully used hourly budget  | 20                | $0.010860           |
| 24 hours at hourly cap    | 480               | $0.260640           |

The last scenario implies 624,000 total tokens under these assumptions and exceeds the documented 200,000 tokens/day limit. Hourly request control alone is insufficient; use small prompts/completions, caching, provider-header handling and additional token budgets if approved. Failed/unknown-token attempts can make cost incomplete; display uncertainty.

Dashboard proposal: quota used/remaining/window, real tokens when known, cache effectiveness, failed/successful attempts, selected model, equivalent estimated USD, and Free-plan billing status. No paid plan or billing activation authorized. Budget exhaustion yields deterministic retrieved facts or a clear unavailable response; incident detection continues. Validate formulas against mocked usage and provider smoke-test metadata before claiming accuracy.
