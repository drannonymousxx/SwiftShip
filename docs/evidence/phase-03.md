# Phase 03 — local SQL financial verification

Starting commit b6b8d7720d4281b954df9ef0866de8917bf5c83a (accepted Phase 02). Work branch phase/03-financial-intelligence. Assignment PDF and engineering pack, P00–P02 reports, P03 handoff and live source/schema were inspected. Security-audit skill was inspected; no dedicated PostgreSQL skill was available in the discovered catalog.

## Implementation and policy

PostgreSQL 17.12 on the disposable loopback cluster. The engine reads only records visible at the fixed analysis time. It uses exact numeric conversion to bigint cents, half-up rounding, 5% Enterprise and 2% Standard penalties, inclusive promised deadlines, strictly more than 48 hours stalled, and strict greater-than billing tolerance (maximum of $2 and 1% of contract). Posted credits allocate once to a charge; unposted claims do not reduce it. Financial ownership is unique by session and economic key. Stalled and orphan/conflict handling are synthetic reserves; overlapping handling reserves are attributed once. Exceptions and ledger records are refreshed transactionally, with existing identity and workflow status preserved. No final dollar amount is calculated in JavaScript.

Migrations 20261230160000 through 20261230160400 provide security-invoker views, materialized snapshot and refresh, and standard UUID identities. Earlier development attempts timed out due to expanded query planning; materialized scope-bounded relations corrected it. An initial deterministic MD5 cast did not conform to UUID validation; a corrective migration uses valid random IDs on insert and preserves them on conflict. A migration initially targeted the public schema and the final corrective migration removes that function and replaces the explicitly scoped one. All nine migrations applied from scratch on swiftship_phase03_release_test with exact LF bytes, and all nine checksums verified on repeat.

## Actual baseline

The tests create new policy-only scopes and run the actual checksum-pinned messy feeds. SQL evidence is [phase-03-sql.json](phase-03-sql.json). 108 active items, 2,610,157 cents total.

| Type | Items | USD cents |
|---|---:|---:|
| SLA_BREACH | 30 | 1528653 |
| BILLING_OVERCHARGE | 62 | 919004 |
| STALLED_SHIPMENT | 9 | 22500 |
| ORPHAN_CONFLICT | 7 | 140000 |

SLA: 30/126 = 23.81%; Enterprise 11/43 = 25.58%; Standard 19/83 = 22.89%. Quarantine open 11. Carrier, impact class, tier and fix-group amounts are included in the actual JSON, and tested to sum exactly.

| Fix | Contributors | USD cents |
|---|---:|---:|
| ENTERPRISE_SLA | 11 | 1025119 |
| CONTRACT_BILLING | 58 | 598261 |
| STANDARD_SLA | 19 | 503534 |

| Individual order | Reason | USD cents |
|---|---|---:|
| SS-0006 | Undelivered past deadline | 435502 |
| SS-0002 | Delivered after deadline | 392501 |
| SS-0013 | Delivered after deadline | 139802 |

Each ranked individual detail includes the matching ERP row, five tracking occurrences and a billing invoice. All 108 economic items have at least one raw evidence link. The independent Python Decimal oracle matches every key, type and cents and exact carrier/type/tier partitions. The baseline remains synthetic and no attempt was made to reproduce the assignment's estimated loss.

## Verification

Private log files are in the Phase 03 visualization/evidence directory. No secrets are committed. Commands below used the selected disposable database owner/runtime connection settings; exact URLs are deliberately omitted. The build used a byte-matched NTFS source copy due to prior verified E: exFAT incompatibility.

| Command | Exit | Observed | Log |
|---|---:|---|---|
| npm.cmd run db:migrate | 0 | 0 applied, 9 verified on repeat | reg-6.log |
| npm.cmd run test:finance | 0 | 2 real PostgreSQL tests | 13-finance.log |
| npm.cmd run verify:finance -- <finance-sql.json> | 0 | 108 independent items, 2610157 cents, partitions matched | reg-7.log |
| npm.cmd run typecheck | 0 | strict types | reg-0.log |
| npm.cmd run lint -- --max-warnings=0 | 0 | no warnings | reg-1.log |
| npm.cmd test | 0 | 9 unit tests | reg-2.log |
| npm.cmd run test:fixtures | 0 | 9 checks | reg-3.log |
| npm.cmd run test:integration | 0 | 11 real database tests | reg-4.log |
| npm.cmd run test:ingestion | 0 | 6 real database tests | reg-5.log |
| npm.cmd run build | 0 | production routes compiled | build.log |
| npm.cmd run test:e2e | 0 | 5 browser tests | e2e.log |
| npm.cmd run test:ingestion:api | 0 | 3 production HTTP tests including finance endpoints and isolation | api-final.log |

Initial API retry test edits caused a duplicate local variable; renamed and reran the actual production HTTP suite successfully. The independent SQL evidence captures rerun and exact replay equality. A controlled reconciliation trigger fails inside ingestion and verifies that all normalized, raw, batch and exception writes roll back. Scope B cannot retrieve scope A's detail.

Phase 04 and frontend handoff contracts are linked from README. Hosted Supabase runtime, pooler, public deployment, dashboard accessibility and applicant customer handover remain subsequent gates.

## Final clean-database verification and security

Final LF migration bytes were applied to a fresh isolated release-test database. npm.cmd run db:migrate (exit 0, 9 applied), npm.cmd run db:policy (exit 0, policy only), npm.cmd run test:finance (exit 0, 2 tests), npm.cmd run verify:finance -- <finance-release-sql.json> (exit 0, 108 items), repeat npm.cmd run db:migrate (exit 0, 0 applied, 9 verified), and npm.cmd run test:integration (exit 0, 11 tests). npm.cmd run test:ingestion also returned exit 0 (6 tests). See release-0.log through release-6.log in the local evidence directory. Latest strict typecheck, lint and finance passed after final test refinements. Git whitespace initially flagged trailing blank lines in three new migration files; corrected and reran on a clean database. Cached Git credential scan and client bundle scan returned exit 1 (no matches). No secrets or customer handover are stored.

## Acceptance gates

| # | Actual gate | State |
|---:|---|---|
| 1 | Four required categories | PASS |
| 2 | Both SLA tiers | PASS |
| 3 | Delivery boundary | PASS |
| 4 | Stall boundary | PASS |
| 5 | Billing tolerance | PASS |
| 6 | Cancelled and duplicate billing | PASS |
| 7 | Posted credits vs claims | PASS |
| 8 | Exact FX | PASS |
| 9 | Valid orphans retained and detected | PASS |
| 10 | Contradictory evidence | PASS |
| 11 | SQL authority | PASS |
| 12 | Complete ledger provenance | PASS |
| 13 | Overlap attribution | PASS |
| 14 | Total at risk | PASS |
| 15 | SLA denominator | PASS |
| 16 | Overcharge amount | PASS |
| 17 | Quarantine KPI | PASS |
| 18 | Carrier partition | PASS |
| 19 | Type partition | PASS |
| 20 | Recovery fix rankings | PASS |
| 21 | Individual rankings | PASS |
| 22 | Filters and scope | PASS |
| 23 | Reconciliation rerun | PASS |
| 24 | Ingestion replay | PASS |
| 25 | Session isolation | PASS |
| 26 | PostgreSQL and independent oracle | PASS |
| 27 | Existing local regressions | PASS |
| 28 | Handoffs | PASS |

Local Phase 03 verdict PASS. Public end-to-end acceptance remains pending. The final evidence JSON is from the clean release-test run.