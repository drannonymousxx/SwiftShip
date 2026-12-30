# Product specification — SwiftShip Control Tower

## Product statement
A logistics revenue-assurance workspace that connects three disconnected systems, detects financial exposure and enables operations/finance to investigate, communicate and resolve issues. Customer: SwiftShip Logistics (fictional B2B operator). Users: VP Operations, Operations Analyst, Finance/Dispute owner; IT supports system access. Brand identity is original, not a copy of existing proprietary dashboards.

## Core promise
Detect → Investigate → Resolve → Measure. On first visit, the evaluator gets a deterministic synthetic demo without login and sees real computed data. Provide clear synthetic-data and policy labels, as-of time, data period, and explain estimated vs confirmed exposure. No landing marketing page, signup barrier, subscription, automated email delivery, production integrations or fake live feeds.

## Routes / priority
| Route | Goal | Priority |
|---|---|---|
| / | VP overview: four required KPI cards, financial split, top three fixes, recent exceptions, filters, evidence panel via selection | Must |
| /exceptions | Searchable/filterable exception queue, exact IDs, carrier/tier/type, risk, state; linked/detail panel | Must |
| /exceptions/[id] | Three source panels, timeline, amount comparison, reasoning, templates | Must |
| /data-health | Source status, ingestion batches, accepted/duplicates/quarantine, replay test; dirty feed later | Must for evidence / stretch control |
| /quarantine | Exact validation reason, preserved raw record; editor/replay only after mandatory | Must basic, S1 editor |
| /carriers | Financial and SLA comparison | Optional, fold into overview if time |
| /disputes | Action workflow and communications | S3; may integrate into exception panel |
| /audit | Read-only action history | S3 |
| /settings/rules | Visible policy/assumption references | Must transparency; can be modal/section |

One screen is enough per assignment. Build a shared workspace shell and consolidate pages before sacrificing functionality. On mobile, cards become stacked with accessible source tabs/stacked panels; on desktop, actual 3-column side-by-side inspection. Do not hide required KPIs behind separate routes.

## User journeys and acceptance
1. **Executive:** open public URL → see SQL-backed KPIs and exposure breakdown → choose carrier/tier/type → rank fixes using active filter scope declared in UI → click exception. Data period/as-of shown.
2. **Investigator:** choose any exception → inspect raw/normalized ERP, chronological carrier events, billing invoices and contracts → read exact rule, source timestamps, amount breakdown, observed evidence vs unknown operational cause → copy relevant communication.
3. **Data operator:** inspect latest batch and quarantine reasons → optional edit invalid field → validate/replay same pipeline → see result, provenance and recomputed totals. Never delete original record.
4. **Finance:** open billing/other eligible issue → optional approve dispute (not email sent), escalate or resolve with reason/evidence → see state and audit entry. Resolved ≠ confirmed recovery; no automatic claim of money recovered.
5. **Demo evaluator:** run same seed twice → see zero additional normalized records → optional dirty feed → see new batch, schema alias normalization, exact duplicate prevention, orphan and malformed outcomes. Demo state belongs only to that viewer.

## Mandatory data display
- KPI total at risk (USD ledger), SLA breach rate (numerator + denominator, tier aware), overcharges found (USD, optionally count), quarantined records (open count).
- Financial risk by type and carrier, explicit unattributed carrier bucket; totals sum exactly; no rounding surprise.
- Top 3 fix groups with calculated dollars and contributing exception/ledger IDs.
- Exception status, order reference (including unmatched source reference), exception ID/type, carrier/tier, impact class, calculation, evidence IDs/timestamps, resolution recommendation. Missing fields are shown as unavailable, never invented.
- Top three exception diagnoses are based on reproducible financial ranking, not the top three fix groups. Show both concepts separately.
- Two required sample emails can be copied/downloaded; use synthetic names/recipients or role-addressed text safely; never send.

## Nonfunctional acceptance
Responsive and keyboard-accessible; semantic headings and labels; visible focus; loading, empty, validation error, stale feed, no data, and unknown carrier states. Inputs bounded and checked. No service credentials in client bundle, no real PII, no cross-visitor leakage. Repeat ingestion data structures consistent; DB or deployment failure explained honestly. No untested claims about real-world SLA or measured customer savings.
