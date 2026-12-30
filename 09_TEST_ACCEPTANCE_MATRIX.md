# Verification matrix and release acceptance

## Evidence standard
For every test record exact command, exit code, commit SHA, actual counts, run time and source output location; for browser include URL/environment, viewport and observed result. Unit tests are not a substitute for real database/hosted tests. All initially NOT_RUN. Use test IDs in names where practical.

| Test | Rubric | Input / assertion |
|---|---|---|
| T01 | A1 | Deterministic fixtures meet all minima independently, manifest hash stable |
| T02 | A2 | Same event ID exact replay = 1 normalized row, raw occurrence count recorded |
| T03 | A2/B4 | Same ID changed payload retained; no silent overwrite; conflict evidence |
| T04 | A2/B1/B3 | Arrival order differs; chronological event_at yields correct latest/delivery |
| T05 | A2 | Supported mixed date, currency formats and zone normalize; SQL FX exact cents |
| T06 | A2/B4 | Valid orphan tracking/billing persist and reconcile, no fabricated order |
| T07 | A3 | Full seed repeated; normalized counts, stable exception IDs, risk cents unchanged |
| T08 | A4 | Invalid amount/date/status/missing field quarantined; raw immutable exact field reason |
| T09 | A4 | Malformed CSV/JSON whole-file error retained safely, no crashed process |
| T10 | A3/A4 | DB storage failure no partial misleading success; batch accounting consistent |
| T11 | B1 | Enterprise late, Standard late, overdue undelivered, exact deadline, cancelled exclusion |
| T12 | B2 | $1k contract+$10 tolerance equality no flag; +$280 full exposure; under-bill no flag |
| T13 | B2 | Cancelled/duplicate shipment billed net of posted credit; refund claim not paid credit |
| T14 | B2 | Duplicate invoice same ID no duplicate loss; distinct duplicate charge with canonical primary |
| T15 | B3 | Exactly 48h no stall; >48h in transit stall; Delivered not stalled |
| T16 | B4 | Orphan invoice unsupported dollars once; contradictory status evidence, unknown carrier bucket |
| T17 | B5 | Exact SQL USD conversion, cents/rounding; no JS/LLM money computation |
| T18 | B5 | Same order overlapping exceptions: distinct loss items; shared handling only once |
| T19 | B5 | Sum by type = sum by carrier = total (including unknown), filtered scope correct |
| T20 | B5/L2 | SLA numerator/denominator and filter semantics; zero denominator N/A |
| T21 | B6 | 3 computed fix groups ranked DESC stable tie, no hardcoding |
| T22 | C1 | Top 3 individual exceptions independently ranked; exact ID, timestamp, invoice vs contract evidence |
| T23 | C2/C3 | Two ready-to-copy templates; exact cents/formats, no unsupported claims/automatic sends |
| T24 | C3 | Template mismatch regression: altered DB amount/record leads to changed grounded output |
| T25 | L2/L3 | Actual four KPI values match SQL; carrier/tier/type controls + empty states |
| T26 | L4 | Open all four categories; ERP/tracking/billing side by side; missing panel honest |
| T27 | L1 | Public URL incognito with no login/API key; fresh synthetic session |
| T28 | security | Two separate incognito sessions; IDs forged/cross-scope reads and writes denied |
| T29 | security | Secrets absent from repo/client bundle; malformed filters/actions return safe error |
| T30 | quality | Keyboard navigation, focus, labels; 1440/1024/768/375 screenshots; no clipping |
| T31 | quality | Clean clone/install, migrations, seed, strict typecheck, lint, tests, build |
| T32 | S1 | Quarantine correction success and original raw preserved; failed retry stays open |
| T33 | S1 | Identical replay key/correction never duplicates records or exposure |
| T34 | S2 | Dirty feed contains alias ERP field, repeat, malformed and orphan; proof persisted |
| T35 | S2 | Live UI refresh and accurate batch counts, bounded repeated simulations |
| T36 | S3 | Approve/escalate/resolve actual state and audit entry persisted in one transaction |
| T37 | S3 | Invalid transition/duplicate action request/cross-session action rejected or idempotent |
| T38 | S3 | Resolve does not fabricate cash recovery; history survives refresh |
| T39 | D1–D5 | User-authored 1–2 page handover contains all required sections, exact numbers and actionable KPIs |
| T40 | S4 | 2–3 minute real walkthrough publicly available, linked in README |
| T41 | release | Both public URLs work independently; deployed SHA matches tested commit, submission form receipt |

## Independent financial acceptance report
Include dataset period, as_of, policy version, counts raw/accepted/duplicate/quarantine by source, active exception count by type/carrier, total cents, split confirmed-disputable vs modeled, three fix groups, three individual exceptions and evidence, SLA numerator/denominator, matched vs orphan billing. Use SQL output and reproducible independent fixture expected calculations; do not claim actual real-world savings. Compare baseline and repeated baseline, and post-simulation separately.

## Severity and release gate
P0: data loss, wrong money, exposure double-count, secret leak, cross-session exposure, deployment inaccessible. Block release.
P1: missing mandatory category/KPI/filter/evidence/quarantine/communications, missing human handover. Block release.
P2: stretch defect or usability degradation. Disable broken stretch and disclose; never break mandatory.
P3: optional polish. Defer.
Final acceptance requires P0/P1 closed or honest blocking disclosure; all must-have gates PASS with evidence, not simply tests passing. Mark stretch separately; no guarantee of marks.
