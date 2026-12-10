# Dashboard UI/UX — selected design, feature implementation pending

Phase1 design selected under delegated authority: navigation/cards/table/chart and palette below; system sans16px, monospace JSON, 4/8px spacing scale, 12px card corners, max1440px content width, single-column under768px, keyboard-visible focus and no color-only statuses. Phase2 delivers a small service-status landing screen only, not a complete dashboard. Phase6 implements feature layouts/states with actual data and verifies contrast/responsiveness. No decorative assets or fabricated sample data.

Selected direction under delegated Phase1 authority; full feature implementation is Phase6. UI-001–004, AI-001/003/008, PROJ-004.

Navigation: Overview, History, Incidents, Assistant; compact AI usage panel available from overview/assistant. Overview contains time range, total/success/failure counts, success rate, average latency, and Recharts latency trend. History has bounded paginated/filterable table and accessible request/response JSON detail panel. Incidents tab shows timestamp, severity, endpoint, observed/baseline latency and measured facts separately from generated hypotheses/recommendations.

Proposed visual system: operational, restrained, system sans-serif, consistent spacing, monospace for JSON/IDs. Candidate colors: canvas `#F8FAFC`, text `#0F172A`, action `#1D4ED8`, success `#166534`, warning `#92400E`, error `#B91C1C`. Verify contrast for actual foreground/background combinations; colors alone never encode status. No unnecessary animation.

Desktop: metric row and chart above history; smaller screens: stacked cards, readable table overflow or selected essential columns, full-width detail/chat panels. Native semantics, keyboard navigation, visible focus, labeled controls, accessible dialogs and status text; charts also offer textual values. Respect reduced-motion preferences and avoid stealing focus when new data arrives.

States: skeleton/loading without fake values; explicit no-data guidance; retryable errors; stale-data timestamp; live/disconnected/reconnecting labels. Reconnect refetches authoritative queries. Preserve filter/sort/page on events; avoid moving rows under keyboard focus unexpectedly.

Assistant: bounded input, range/timezone context, progress status, streaming answer where supported, clear fallback/quota notice, usage counters with equivalent-cost wording. Do not display internal SQL, prompt internals, or infrastructure configuration in routine reviewer flows. Empty data and insufficient baseline are honest states; never seed fabricated production monitoring to make the screen look busy. Final typography/component specifications and responsive acceptance cases remain Phase 1/6 work.
