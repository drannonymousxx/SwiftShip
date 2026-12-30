# Human-only customer handover worksheet (DO NOT submit as CUSTOMER_HANDOVER.md)

The assignment explicitly says AI coding assistants are allowed, but **you must write the handover yourself**. This worksheet provides blank prompts and evidence checklist only. Do not ask an agent to generate, edit or paraphrase the completed CUSTOMER_HANDOVER.md. Write the final 1–2 pages in your own words addressed to SwiftShip's VP of Operations.

## Evidence to request from SQL/agents before you write
- [ ] Actual 30-day as-of/window and synthetic policy version.
- [ ] Total risk and split between disputable charges, contractual modeled penalties, modeled handling reserve.
- [ ] Top three fixes by computed value; reconcile sums and include exact amounts.
- [ ] Relevant high-value order/invoice IDs and timestamps; reason observed vs unknown.
- [ ] Baseline SLA numerator/denominator, overcharge count/cents, quarantine count, accepted/raw counts.
- [ ] What was actually deployed and tested; limitations (synthetic feeds, assumptions, no real settlement).
- [ ] Confirmed recovered amount, if truly supported; otherwise distinguish potential opportunity and unverified actual recovery.
- [ ] Your proposed target metrics and owners; present targets as targets, not attained results.

## Blank prompts for your own writing
### 1. Executive diagnosis and monthly savings opportunity
In your own words: what are the biggest loss mechanisms? What exact dollars were calculated for the synthetic 30-day dataset? Which are directly disputable, which are modeled, and why is the $18,000 scenario estimate not actual measured savings? What opportunity is realistic to verify with live SwiftShip data?

Your notes: _______________________________________________

### 2. Day 1 — what works today
What does the VP's team actually have on the deployed app? Which staff member does what tomorrow? What is not yet connected to real systems?

Your notes: _______________________________________________

### 3. Days 2–30 — access and outcomes
- Week 2: What ERP/carrier/billing access and data-owner approvals are needed? Which contracts, currency/penalty mappings and timestamp semantics need validation?
- Week 3: What reconciliation/dispute pilot, finance ownership and feedback would establish validated amounts?
- Week 4: What rollout, control and recovery verification would prove results? Who reports to VP?

Your notes: _______________________________________________

### 4. Runbook: carrier feed down
What evidence tells the ops team a feed is down (last successful ingestion vs expected cadence)? What does the operator do, who is notified, what data should not be assumed, how is backlog replayed without duplicates, how does the operator verify health and close incident? Include escalation timing as proposed target.

Your notes: _______________________________________________

### 5. Runbook: quarantine pileup
What threshold/age triggers review? Who reads exact reason, corrects safe fields or contacts owning source, replays, checks accepted counts and reconciliation impact? When should an operator escalate a schema change? What remains auditable?

Your notes: _______________________________________________

### 6. 30-day KPIs
Choose 4–6 metrics with baseline (actual or “to establish”), target, owner, frequency, method and cash verification. Examples of metric concepts (design your own targets): duplicate count, reconciliation coverage, dispute review time, quarantine age, SLA compliance, confirmed recovered cash vs validated disputes. Recovery should be linked to posted credits/refunds or ledger settlement, not resolved UI status.

Your notes: _______________________________________________

## Independent self-review
- [ ] 1–2 pages; plain English, no unnecessary engineering jargon.
- [ ] Accurate, source-grounded dollars and explicit synthetic assumptions.
- [ ] VP knows specific Day 1 action and who owns Weeks 2–4 access/actions.
- [ ] Both runbooks have clear triggers, steps, owner and confirmation.
- [ ] KPI definitions show how 30-day financial improvement will be verified.
- [ ] I personally wrote every sentence of the submitted file.
