# Phase 02 observed evidence

## Context and database
The original AntBox PDF (3 pages, SHA-256 a8cdb1f49499e8f9008697ddccdb9b09894b05364da0e0fc0f4830086313e8eb) and engineering pack were inspected with the Phase 00/01 evidence, Phase 02 handoff, schema and source fixture contracts. The clean starting branch was phase/01-data-foundation at 016d44540ba494735edc931d4ae1a61d6afefeea. Phase 02 uses phase/02-ingestion-engine. PDF and defensive security skills were consulted. No dedicated PostgreSQL skill was installed.

The PostgreSQL 17.12 native loopback server remained available at 127.0.0.1:55432. A new swiftship_phase02_test database and dedicated unprivileged runtime login were created. Four migrations applied to the empty DB and the repeat verified all four. The policy-only setup populated no normalized source rows. The test suite then created fresh scopes and imported actual checksum-verified raw files. No canonical fixture seed was used in an acceptance scope.

## Observed acceptance
| Source | Received | Inserted | Exact dup | Conflicting dup | Quarantined |
|---|---:|---:|---:|---:|---:|
| ERP | 132 | 128 | 1 | 0 | 3 |
| Tracking | 647 | 642 | 1 | 1 | 4 |
| Billing | 162 | 157 | 1 | 0 | 4 |
| Total | 941 | 927 | 3 | 1 | 11 |

The conflict count is a subset of quarantine. All 4 valid orphan source records remained normalized. The verified database snapshot includes source SHA-256 and actual batch identifiers, all quarantine reasons and source IDs, normalized dates/monetary values, chronology and replay audit links in [phase-02-sql.json](phase-02-sql.json).

| Stage | Orders | Events | Invoices | Raw | Open quarantine | Batches | Requests |
|---|---:|---:|---:|---:|---:|---:|---:|
| Before | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| After import | 128 | 642 | 157 | 941 | 11 | 3 | 3 |
| After exact replay (same and new keys) | 128 | 642 | 157 | 941 | 11 | 3 | 6 |

Same-key retry returned the prior batch with no writes; new-key replay reused its batch and appended one request audit per feed. Financial replay verification belongs to P03.

## Executed service and regression evidence
| Command | Exit | Observed result | Log |
|---|---:|---|---|
| npm.cmd run db:migrate | 0 | Four applied on fresh DB | 02-migrations.log |
| npm.cmd run db:policy | 0 | Policy verified; no source records loaded | 04-policy-only.log |
| npm.cmd run test:ingestion | 0 | Six real PG tests. Actual counts, replay, aliases, whole-file and sibling errors, concurrent requests, rollback and scope | 21-ingestion-evidence.log |
| npm.cmd run typecheck | 0 | Strict Next route types and TypeScript | 11-typecheck.log |
| npm.cmd run lint -- --max-warnings=0 | 0 | No errors or warnings | 15-lint.log |
| npm.cmd test | 0 | Nine unit cases | 16-unit.log |
| npm.cmd run db:migrate (repeat) | 0 | Zero applied, four already verified | 17-migrations-repeat.log |
| npm.cmd run test:integration | 0 | Eleven Phase 01 test results | 18-phase01-integration.log |
| npm.cmd run test:fixtures | 0 | Nine independent fixture tests | 19-fixture-regression.log |
| npm.cmd run db:generate -- --check | 0 | Eleven fixture outputs byte-identical | 20-fixture-reproduce.log |
| npm.cmd run build (Turbopack on E:) | 1 | exFAT cannot create pg dependency junction | 12-build.log |
| npm.cmd run build (webpack on E:) | 1 | Debug run confirmed EISDIR on route file readlink | 22-build-webpack.log, 25-workspace-build-debug.log |

During initial execution a CSV package overload needed a type assertion and two Vitest 5 incompatibilities required corrections. A failed baseline assertion showed one extra tracking rejection due to unzoned test dates interpreted as local time. Query evidence showed the valid TRK-0007-05 source record. Explicit UTC setup resolved it without fixture changes. All failed logs are kept.

## Boundaries
T02–T10 service tests cover duplicate conflicts, time-order, date and decimal validation, accepted orphans, quarantine and controlled transaction rollback. F08–F12/OVERLAP source facts are stored and tested for financial readiness; authoritative matching/amounts remain Phase 03. F14/F15 alias mapping and rejection are verified. HTTP route and full build acceptance are recorded below once completed.

## Production verification and final acceptance

The E: exFAT drive rejected both Turbopack dependency junction and webpack route-file readlink operations. An NTFS source copy installed 416 packages with npm ci --no-audit --no-fund (exit 0, 23-ntfs-install.log). Its runtime/configuration/fixture files were independently hash-compared against the E: workspace (67 paths, zero differences; 34-source-comparison.log). The first NTFS production build passed; its first HTTP suite failed because Next.js represented a bodyless POST as an empty stream. Session bootstrap now checks actual bytes and rejects nonempty bodies.

| Command | Exit | Observed result | Log |
|---|---:|---|---|
| npm.cmd run typecheck | 0 | Final test and route types | 26-typecheck-final.log |
| npm.cmd run lint -- --max-warnings=0 | 0 | Zero warnings | 27-lint-final.log |
| npm.cmd run build on NTFS | 0 | All six dynamic API routes and shell compiled on corrected source | 31-build-corrected.log |
| npm.cmd run test:ingestion:api on NTFS | 0 | 3 passed; local HTTP bootstrap, replay, scope, request validation, rate limit, expiry, safe SQL failure rollback | 32-http-corrected.log |
| npm.cmd run test:e2e on NTFS, Chrome | 0 | 5 passed; four viewport widths plus keyboard 404 recovery | 33-browser-final.log |

The controlled database failure returned a safe 500 with a correlation ID instead of private diagnostic detail; the transaction restored all counts. In the service test the forced failure left the session with zero raw, normalized, quarantine, batch, request and mutation/revision writes. Real HTTP tests used two separate cookie jars and verified foreign IDs return 404. Exact replay returns the original saved batch, with Idempotent-Replay=true.

| # | Gate | Result |
|---|---|---|
| 1 | Actual messy files through real engine | PASS |
| 2 | Four mandatory fault families | PASS |
| 3 | Expected valid records accepted | PASS |
| 4 | Exact duplicates do not duplicate normalized rows | PASS |
| 5 | Conflicts retain original accepted rows | PASS |
| 6 | Out-of-order chronology | PASS |
| 7 | Mixed dates | PASS |
| 8 | Exact monetary parsing | PASS |
| 9 | Invalid/ambiguous data quarantined | PASS |
| 10 | Precise unreadable record reasons | PASS |
| 11 | Orphan retention | PASS |
| 12 | Original evidence preservation | PASS |
| 13 | Accounting equality | PASS |
| 14 | Replay normalized counts stable | PASS |
| 15 | Replay quarantine count stable | PASS |
| 16 | Concurrent duplicate handling and rollback | PASS |
| 17 | Scoped local backend and database authorization | PASS |
| 18 | Real API and service contracts | PASS |
| 19 | Existing regression checks on compatible filesystem | PASS |
| 20 | Phase 03 handoff | PASS |

Overall Phase 02 PASS for local real-PostgreSQL ingestion. Part A ingestion acceptance is verified locally. Hosted CI, deployment, Supabase TLS and pooler behavior, expired-session cleanup and financial reconciliation/replay parity remain future checks. Windows browser production build verification requires NTFS; the source branch remains on E:.

Tested implementation commit: 3eb8283d515ce78cfaf38b1ee0feed538db4b9fd. Evidence/status commit contains Markdown only.
