# Phase 04 — verified local diagnosis and communications

## Starting state

Started from accepted Phase 03 commit dc81ae11e0b1e28802b25a3a0cea266e667ccbd2 with clean working tree. Branch phase/04-diagnosis-communications. The original three-page assignment was extracted with pypdf, canonical engineering pack and previous evidence/handoffs inspected, relevant installed security-audit skill read. Existing approved finance SQL and migrations preserved. Design implementation remains Phase 05 under the existing design instructions.

PostgreSQL 17.12, disposable swiftship_phase03_release_test at loopback; separate owner and restricted runtime connections. Migration repeat verified nine migrations with no changes. New test sessions initially contain policy data only and ingest the real three checksum-pinned messy feeds.

## Results

Actual current independent SQL ranking and separately verified ledger remain unchanged: 108 active items; 2,610,157 cents total; 919,004 billing overcharge cents; 30/126 SLA breaches (23.81%); 11 open quarantine. Python Decimal confirmed all 108 financial items and exact type/carrier/tier partitions.

| Ranked individual order | ID in the captured synthetic scope | Impact cents | Contract cents | Invoiced cents |
|---|---|---:|---:|---:|
| SS-0006 | 67c00a45-fd41-45f5-9dcf-2698f3fc038d | 435502 | 90921 | 175300 |
| SS-0002 | 408fc282-0b15-4086-bafb-5101a36b144d | 392501 | 107179 | 107470 |
| SS-0013 | d6087305-722b-4dea-9790-9084e2ea1c25 | 139802 | 46094 | 45503 |

The generated plain-English diagnosis and actual drafts are in [phase-04-communications.json](phase-04-communications.json). Each top diagnosis cites seven raw occurrences, including the ERP, five tracking events and invoice. SS-0006 has additional independent billed excess and stalled exposure. SS-0002 is one second late under the synthetic flat 5% policy. SS-0013 has a later contradictory InTransit event and separately attributed modeled reserve; its ranked individual penalty remains separate.

The carrier dispute uses SS-0006 invoice INV-0006 (84379 cents of potential disputed billing exposure), while the customer update uses its shipment/SLA evidence with no internal contract figures. The separate posted-credit case SS-0014 is also verified. Missing ERP/contract and missing tracking/invoice are explicit. All four category renderers tested. No actual mail sending or external dependency.

## Grounding and security

Read one scoped repeatable-read transaction using existing finance detail and policy/related ledger queries. Canonical render uses exact source facts and integer-cent formatting. Candidate response compared with independently regenerated scoped database response. Tests compare raw IDs, refs and source types against raw records; invoices and their original currency, exact amount, UTC timestamp, and kind against actual normalized invoice rows. Injected monetary text, altered invoice ID and changed timestamp rejected; a controlled one-cent change to disposable scope ledger changed generated content and invalidated old response, then restored it. Financial overview matched before/after. An untrusted markup-like identifier is treated as literal quoted text; an unrelated customer reference containing instruction-like content never enters the diagnosis. Frontend must render text safely.

Production HTTP verifies 200/no-store, 400 invalid UUID, 401 missing cookie, 404 other scope and 405 POST. The route has no write or transmission capability. Hosted privileges and public UI checks remain later gates.

## Commands and evidence

Logs in the local Phase 04 evidence directory (actual private connection values excluded).

| Command | Exit | Observed result | Log |
|---|---:|---|---|
| npm.cmd run db:migrate | 0 | 9 verified, 0 reapplied | reg-8.log |
| npm.cmd run test:communications | 0 | 2 PG tests (T22–T24 and supplementary cases) | communications-release.log |
| npm.cmd run typecheck | 0 | strict types | type-final.log |
| npm.cmd run lint -- --max-warnings=0 | 0 | zero warnings | lint-final.log |
| npm.cmd test | 0 | 9 tests | reg-3.log |
| npm.cmd run test:fixtures | 0 | 9 tests | reg-4.log |
| npm.cmd run test:integration | 0 | 11 PG tests | reg-5.log |
| npm.cmd run test:ingestion | 0 | 6 PG tests | reg-6.log |
| npm.cmd run test:finance | 0 | 2 PG tests | reg-7.log |
| npm.cmd run verify:finance -- <finance.json> | 0 | 108 items, exact total 2610157 | oracle.log |
| npm.cmd run build | 0 | production dynamic communications route | build-final.log |
| npm.cmd run test:e2e | 0 | 5 Chrome smoke tests | e2e-final.log |
| npm.cmd run test:ingestion:api | 0 | 3 production HTTP tests, including communications | api-final.log |

Git diff --cached --check initially flagged trailing blank lines; corrected and final check returned exit 0. Git credential and production client bundle pattern scans returned exit 1 (no matches). The first communication integration attempt used an undersized test idempotency key; the second asserted a timestamp without its actual microsecond precision. Corrected both and reran. Final code preserves exact elapsed seconds without rounding. Production build used the hash-compared NTFS source copy (126 paths); E: is exFAT. Browser tests exercised existing shell, while communications were verified at HTTP layer. No full dashboard implemented.

## Acceptance gates

| # | Gate | Result |
|---:|---|---|
| 1 | Actual SQL-ranked individual exceptions | PASS |
| 2 | Three plain-English diagnoses | PASS |
| 3 | Correct order and exception IDs | PASS |
| 4 | Exact source timestamps | PASS |
| 5 | Contract and invoice amounts | PASS |
| 6 | Financial classification | PASS |
| 7 | Unknown physical root cause identified | PASS |
| 8 | Four category renderers | PASS |
| 9 | Carrier dispute draft | PASS |
| 10 | Customer update draft | PASS |
| 11 | Financial/source grounding | PASS |
| 12 | Intentional mismatch rejected | PASS |
| 13 | Missing evidence represented | PASS |
| 14 | Scoped API | PASS |
| 15 | No transmission or action capability | PASS |
| 16 | Financial baseline unchanged | PASS |
| 17 | Local regression checks | PASS |
| 18 | Frontend handoff | PASS |
| 19 | Factual handover evidence | PASS |
| 20 | Applicant retains handover authorship | PASS |

Local Phase 04 verdict PASS. Copy/export UI, public dashboard, hosted integration and personal handover remain subsequent acceptance gates. [Phase 05 handoff](../phase-05-handoff.md), [factual evidence export](phase-04-handover-facts.json).
