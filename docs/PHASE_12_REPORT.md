# Phase12: container hardening and live Groq verification

Authorized scope: local container hardening/review and controlled live provider checks. No cloud deployment, paid resources, schema changes or development fixtures.

## Delivered

Pinned the reviewed Node22 bookworm-slim multi-platform digest. Separated runtime from build tooling, removed npm/npx/Corepack from production, refreshed installed Debian packages and bounded healthcheck time. Added a standalone local production rehearsal Compose file and the same restricted runtime in CI: non-root UID1000, read-only root, dropped capabilities, no-new-privileges,128 PIDs,512MiB RAM/1CPU,16MiB noexec temporary space and init/graceful shutdown. Rehearsal binds loopback3300, rotates logs, uses an ephemeral process-only scheduler secret and runs external scheduling against configured development Neon. It never migrates automatically.

Added scripts/verify-container.mjs to verify actual inspect/kernel/filesystem restrictions, absent environment/tooling and compiled API/DB/frontend access. Hosted CI executes this check alongside its production browser suite. Optional reviewer PostgreSQL persistence was unnecessary: supplied Neon persists data and isolated test storage remains disposable.

## Verification

Controlled Groq calls succeeded using openai/gpt-oss-120b: strict structured output (127 input/34 output tokens), assistant intent plus live SSE answer (52 deltas, modeAI), and an AI payload summary of39 actual responses. Shared durable accounting reported four physical calls,1470 input/366 output tokens,16 remaining and unknown usage0 at inspection. No provider key, raw questions or credentials were printed. Development API was recreated with the supplied key. Incident provider behavior remains covered with mocks; no fake live incident was created.

Full container check passed155 unit/UI tests, lint/format/types/coverage/builds. Separate guarded PostgreSQL suite passed46 integration tests. npm audit found0 vulnerabilities. Docker build validation passed with no warnings. Hardened production browser suite passed all screens/five widths/axe/offline recovery using isolated fixtures, with zero live provider calls. Actual Neon rehearsal passed runtime restrictions, readiness, frontend, unauthorized scheduler401 and stored-record retrieval after restart; shutdown exited0. An initial local test timeout under concurrent scan load was rerun successfully without weakening assertions. A transient Neon503 recovered on the next read; dependency failure stays distinct from liveness.

Image layer/configuration scan found none of the configured secrets. The first archive-based vulnerability scan timed out; the successful scan used the official Trivy0.77.0 image with a temporary local Docker socket and a local scanner cache. No image was pushed to a registry or external scanning service. Scanner image digest: sha256:6c905f47039ccead7e05e9c452b9a880e02d5a410d7eb6b70fa71fd9f7f54a36.

## Advisory review

Initial scan found51 fixable package/advisory occurrences. The runtime now upgrades16 Debian packages from official repositories before removing apt indexes. Final rescan found zero remaining fixable package advisories. Remaining vendor findings: {"LOW": 97, "MEDIUM": 96, "HIGH": 8, "UNKNOWN": 17, "CRITICAL": 1}. High findings remain unpatched upstream; the critical zlib source finding is discussed below. Hosted [CI run48772041416](https://github.com/ali-bakht-jafry/Pulse-AI/actions/runs/48772041416) passed for97f499025fdbc05c2fe4bba021a7c4ac95aa804f, including all201 tests, browser accessibility, runtime restrictions and coverage artifact upload. Counts are package/advisory occurrences, not unique vulnerabilities or exploitability proof.

Trivy reports CVE-2023-45853 against zlib. Debian explicitly ignores this source-package finding for bookworm because contrib/minizip is not built into the affected binary packages; see [Debian tracker](https://security-tracker.debian.org/tracker/CVE-2023-45853). No ignore file hides findings. Remaining unpatched vendor findings must be reviewed before deployment and refreshed as upstream patches arrive; do not describe this image as vulnerability-free.

Final local image size:126,596,232 bytes (Docker inspect). Residual high/critical package findings, without suppression:

| Advisory       | Severity | Packages                             | Vendor status |
| -------------- | -------- | ------------------------------------ | ------------- |
| CVE-2026-41992 | HIGH     | gzip                                 | fix_deferred  |
| CVE-2026-54369 | HIGH     | libacl1                              | fix_deferred  |
| CVE-2026-16742 | HIGH     | libsystemd0, libudev1                | fix_deferred  |
| CVE-2025-69720 | HIGH     | libtinfo6, ncurses-base, ncurses-bin | affected      |
| CVE-2026-9538  | HIGH     | perl-base                            | fix_deferred  |
| CVE-2023-45853 | CRITICAL | zlib1g                               | will_not_fix  |

## Reproduction and limits

See SETUP/DEPLOYMENT for production rehearsal commands and TESTING for isolated CI checks. Run image scans locally against the final image, keep reports in ignored artifacts, refresh the base digest and official package upgrades periodically, then rerun CI/runtime checks. Debian package sources are intentionally current at build time, so a pinned base alone does not make builds byte-for-byte reproducible. Liveness does not prove DB/provider availability; deployment topology, trust-proxy settings, free-host capacity and public acceptance belong to Phase13. Phase14 covers final submission.
