# AntBox rubric → engineering evidence

Source: supplied 3-page assignment PDF. Due Thu 31 Dec 2026, 12 PM IST. Public GitHub + public live link via email-linked submission form with KIIT email. The company scenario estimates $18,000/month in loss; this is not a measured baseline or a target that synthetic data must equal.

## Mandatory scoring (70 marks)
| ID | Marks bucket | Exact obligation / practical interpretation | Phase | Required evidence |
|---|---|---|---|---|
| A1 | A (15) | 50+ ERP orders, 150+ tracking events, 50+ invoices in messy seed | P01 | Raw/accepted counts, manifest, reproducible generator |
| A2 | | same event ID duplicates, out-of-order events, mixed date or currency formats, orphan records | P01–02 | Fixture cases + raw payloads + tests |
| A3 | | same batch loaded twice without duplicating records | P02 | Before/after SQL counts, exception/financial equivalence |
| A4 | | unreadable data quarantined, never dropped, exact failure reason | P02 | Quarantine rows, original payload, code/path/reason |
| B1 | B (20) | SLA breach: late delivery OR past deadline and undelivered; Enterprise vs Standard | P03 | Boundary and both-tier SQL tests |
| B2 | | billing charge exceeds contract beyond tolerance, or bill for cancelled/duplicate shipment | P03 | Rate, tolerance, cancelled, duplicate, credits tests |
| B3 | | stalled in transit >48h without tracking update | P03 | 48h boundary and chronology tests |
| B4 | | orphan tracking/billing or contradictory status | P03 | Orphan + conflict fixtures/tests |
| B5 | | dollar impact calculated in code, total by exception type and carrier | P03–05 | SQL ledger, reconciled totals, denominator disclosures |
| B6 | | rank 3 most valuable fixes, with computed dollars | P03–05 | Ranked SQL output, explicit fix-group mapping |
| C1 | C (15) | top 3 exceptions: plain-English root cause, exact order ID, timestamps, invoiced vs contracted | P04 | Evidence-backed three ranked diagnoses, source IDs |
| C2 | | carrier dispute notice + customer update ready to send | P04–05 | 2 rendered templates, copy/export, verified values |
| C3 | | every ID and dollar in communications matches DB; optional LLM requires mismatch check | P04 | Automated grounding test; deterministic template default |
| D1 | D (20) | CUSTOMER_HANDOVER.md, 1–2 pages, VP of Operations; personally authored | P06-human | Actual user-written document, review checklist |
| D2 | | diagnosis, largest loss drivers, monthly savings opportunity | P06-human | Verified SQL evidence supplied to user, distinctions |
| D3 | | Day 1 and Weeks 2–4 plan; what needs SwiftShip IT/ERP access | P06-human | Human-authored schedule/ownership |
| D4 | | runbook for carrier feed down or quarantine pileup | P06-human | Human-authored steps, owners and escalation |
| D5 | | 30-day KPIs demonstrating money recovery | P06-human | Measurable KPI definitions/targets and baselines |

Marks are awarded by AntBox, not subdivided or guaranteed by this pack. Live dashboard is mandatory even though not a separately numbered mark bucket.

## Live dashboard gates
| ID | Requirement | Phase | Evidence |
|---|---|---|---|
| L1 | Public deployed site, no login/key/local setup | P06/P09 | Incognito URL smoke test and timestamp |
| L2 | Total $ at risk, SLA breach rate, overcharges found, quarantined records | P05 | UI/DB comparison, test screenshots |
| L3 | Carrier, tier, exception type filters | P05 | E2E filter tests including empty state |
| L4 | Click any exception; ERP, tracking and invoice side by side | P05 | E2E all types; explicit missing-data treatment |

## Stretch (up to 10 each; maximum 30 total)
| ID | Item | Plan | Evidence |
|---|---|---|---|
| S1 | Edit quarantined record in UI and replay pipeline | P07, priority 1 | Successful correction/replay + failed validation + preserved raw evidence |
| S2 | Simulate dirty feed live including renamed ERP column | P07, priority 2 | Simulation batch with alias, repeat, orphan, quarantine, recomputation |
| S3 | Approve Dispute, Mark Resolved, Escalate saved to audit log | P07, priority 3 | Persisted transitions and idempotent action tests |
| S4 | 2–3 minute customer walkthrough linked in README | P09, redundancy | Actual public video + duration + README link |
| S5 | LLM diagnosis with grounding check + fallback | Deferred | Only if expressly approved and quality gates already pass |

## Nonnegotiable rules (PDF p.1)
Money calculated in SQL/Python, no LLM estimation; plain words; AI coding assistants allowed, handover authored by user; live interview debugging a broken record. Exact numbers over estimates, customer knows next action, honest limitations over polish.

## Release rule
No rubric item may be marked PASS based on scaffolding, screenshots with placeholder numbers, unit tests alone for hosted behavior, or agent assertions. Reference commit, test output/query/batch ID and observed URL when applicable.

## Phase 00 verified PDF-to-delivery mapping

Original private PDF inspected in full, pages 1–3, SHA-256 `a8cdb1f49499e8f9008697ddccdb9b09894b05364da0e0fc0f4830086313e8eb`. Status below applies to implementation/acceptance. The PDF gives A 15, B 20, C 15, D 20, with a stretch ceiling of 30 and up to 10 per item. The dashboard and public submission are mandatory.

| ID | PDF page/section | Phase | Module or owner | Required test | Required evidence | Current status |
|---|---|---|---|---|---|---|
| A1 | 2 A | P01 | data/seeds, supabase/migrations | T01 | Manifest, independent unique counts ≥50/150/50 and fixture checksum | VERIFIED P01 |
| A2 | 2 A | P01–02 | data/fixtures, lib/ingestion | T02–T06 | Exact webhook replay, chronology, mixed date/currency and accepted orphans | VERIFIED P02 locally |
| A3 | 2 A | P02 | lib/ingestion, supabase/tests | T07 | Two observed batch runs, same canonical row counts and, after P03, exposure | VERIFIED P02 ingestion; financial replay P03 |
| A4 | 2 A | P02 | lib/validation, lib/ingestion | T08–T10 | Retained raw text, exact code/path/reason and atomic batch output | VERIFIED P02 locally |
| B1 | 2 B | P03 | supabase/migrations, lib/services | T11 | Both tiers, delivered/undelivered and deadline/cancel boundaries | PLANNED |
| B2 | 2 B | P03 | supabase/migrations | T12–T14 | SQL expected amounts for tolerance, credits, cancelled and duplicate charges | PLANNED |
| B3 | 2 B | P03 | supabase/migrations | T15 | Exactly 48h versus above threshold, delivery exclusion | PLANNED |
| B4 | 2 B | P03 | supabase/migrations | T03,T06,T16 | Orphan billing/tracking and contradictory status evidence | PLANNED |
| B5 | 1 rules, 2 B | P03–05 | supabase/migrations, lib/services | T17–T20 | Ledger exact cents per problem and SQL partitions by type/carrier | PLANNED |
| B6 | 2 B | P03–05 | lib/services, app | T21 | Three ranked fix groups with independently verified cents | PLANNED |
| C1 | 3 C | P04 | lib/communications | T22 | Top three ranked exceptions, order ID, timestamps, billed/contracted comparison and diagnosis | PLANNED |
| C2 | 3 C | P04–05 | lib/communications, components | T23 | Two ready-to-copy notices with next action | PLANNED |
| C3 | 3 C | P04 | lib/communications | T23–T24 | All IDs and dollars match database; regression when amounts or refs change | PLANNED |
| D1 | 1 rules, 3 D | P06 | Applicant only / CUSTOMER_HANDOVER.md | T39 | Personally authored 1–2 pages for VP Operations, plain language | PLANNED |
| D2 | 3 D | P06 | Applicant only | T39 | Largest losses and monthly opportunity grounded in SQL evidence | PLANNED |
| D3 | 3 D | P06 | Applicant only | T39 | Day 1 and Weeks 2–4 milestones, access and owners | PLANNED |
| D4 | 3 D | P06 | Applicant only | T39 | Carrier outage and quarantine escalation runbooks | PLANNED |
| D5 | 3 D | P06 | Applicant only | T39 | 30-day KPIs that distinguish exposure from verified recovery | PLANNED |
| L1 | 1 submit, 3 dashboard | P06/P09 | Vercel app, lib/demo | T27,T41 | Public URL opens incognito without login, local setup or evaluator API key | VERIFIED HOSTED |
| L2 | 3 dashboard | P05 | app, lib/services | T20,T25 | Four visible KPIs with SQL parity and honest missing states | VERIFIED LOCAL |
| L3 | 3 dashboard | P05 | app, lib/contracts | T25 | Carrier, tier and exception type filters | VERIFIED LOCAL |
| L4 | 3 dashboard | P05 | app/exceptions, components | T26 | Every exception clickable; ERP/tracking/invoice side by side | VERIFIED LOCAL |
| S1 | 3 stretch item 1 | P07 | quarantine workflow | T32–T33 | Edit/replay, atomic checks and original preserved | VERIFIED HOSTED |
| S2 | 3 stretch item 2 | P07 | simulation workflow | T34–T35 | Real appended fixture outcomes including renamed ERP column | VERIFIED HOSTED |
| S3 | 3 stretch item 4 | P07 | actions and audit | T36–T38 | Three transitions with persisted audit history | VERIFIED HOSTED |
| S4 | 3 stretch item 5 | P09 | Applicant video, README | T40 | Actual public 2–3 minute walkthrough linked in README | PLANNED |
| S5 | 3 stretch item 3 | Deferred | communications extension | T24 plus fallback and grounding integration | Grounding rejects mismatches and template fallback shown on API failure | DEFERRED |
| R1 | 1 submission | P09 | GitHub, Vercel, applicant | T41 | Public repository and live URL both verified incognito at release SHA | PLANNED |
| R2 | 1 submission | P09 | Applicant | T41 | KIIT sign-in, form receipt before 31 Dec 2026 12 PM IST | PLANNED |
| I1 | 1 interview | P09 | Applicant and independent QA | Live rehearsal in 13_INTERVIEW_WALKTHROUGH.md | Applicant locates error, corrects and retries through pipeline and explains result | PLANNED |
| Q1 | 1 rules and scoring | P03–09 | All modules | T17,T23,T39,T41 | Exact SQL figures, plain language, customer next actions, honest limitations and no LLM totals | PLANNED |

[Phase 01 evidence](docs/evidence/phase-01.md) covers T01 and the fixture/storage prerequisites of T02–T06. Part A acceptance remains pending the real Phase 02 pipeline.

[Phase 02 evidence](docs/evidence/phase-02.md) records the real messy-source ingestion results and T02–T10 local acceptance. Financial replay is verified in Phase 03.

## Phase 03 verification update

B1, B2, B3, B4, B5 and B6 are verified locally using real PostgreSQL and actual messy ingestion. Every ledger item matched an independent Decimal oracle. Tests cover T11–T21 financial rules, boundary and partition checks, scope, replay and transaction rollback. [Evidence](docs/evidence/phase-03.md) and [actual SQL output](docs/evidence/phase-03-sql.json). Dashboard display, public deployment and later cross-feature acceptance remain pending.

## Phase 04 verification update

C1, C2 and C3 verified locally for T22–T24 using the actual PostgreSQL reconciliation ranking and scoped evidence. Both drafts are generated from existing records, and altered money, IDs and timestamps are detected. [Generated communications](docs/evidence/phase-04-communications.json), [factual handover evidence](docs/evidence/phase-04-handover-facts.json), [Phase 05 frontend handoff](docs/phase-05-handoff.md). Copy/download controls and public UI acceptance remain Phase 05/P06.

## Phase 06 integration update

The public repository snapshot contains the same committed files as the accepted Phase 05 checkpoint. A1–A4, B1–B6, C1–C3 and L1–L4 were checked on the existing public Vercel deployment with hosted PostgreSQL. The public GitHub repo and application links are available. D1–D5/T39 and the T41 submission receipt remain the applicant's responsibility. [Phase 06 evidence](docs/evidence/phase-06.md)

## Phase 07 verification update

S1–S3 and T32–T38 passed against the public application using hosted PostgreSQL. A fresh independent session retained the Phase 06 baseline of 108 items and $26,101.57. D1–D5, the optional walkthrough, and submission remain applicant-owned. [Phase 07 report](docs/evidence/phase-07.md) · [Hosted results](docs/evidence/phase-07-hosted.json)

## Phase 08 independent QA update

- Recorded 2026-12-30T23:39:09.5919544+05:30 on phase/08-independent-qa. Independent QA re-ran the real PostgreSQL ingestion, financial oracle, communications, HTTP API, and browser/workflow suites on the existing production baseline and the minimal patched CSV candidate.
- A1–A4, B1–B6, C1–C3, L1–L4 and S1–S3 verified. T30 PARTIAL for chart axis contrast (3.06:1); keyboard, reduced motion, responsive widths, empty/error states and focus restoration passed.
- Part D/T39 NOT COMPLETE; CUSTOMER_HANDOVER.md absent. Submission receipt and optional video remain applicant-owned. See [independent Phase 08 report](docs/evidence/phase-08.md) and [Phase 09 handoff](docs/phase-09-handoff.md).
