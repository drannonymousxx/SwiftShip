# Phase 04 — diagnosis and communications handoff

Phase 03 exposes actual scoped reconciled findings from the messy baseline. The SQL ledger is the monetary authority. Phase 04 owns diagnosis and customer communications only; do not recompute amounts or rank in application code.

## Setup

Use the Phase 03 branch. On a disposable PostgreSQL database, set DATABASE_URL to the migration owner, run npm ci, npm run db:migrate and npm run db:policy if policy rows are absent. Use the distinct restricted runtime login for the application's DATABASE_URL per README. Bootstrap through POST /api/demo/session; it processes the checksum-pinned actual feeds and reconciles in the same transaction. For tests, set TEST_DATABASE_URL and INGESTION_TEST_DATABASE_URL to distinct owner and runtime test URLs, run npm run test:finance. Optional SWIFTSHIP_PHASE03_EVIDENCE_FILE captures the independent verifier input. Run npm run verify:finance -- <evidence-file>.

## Evidence contract

- GET /api/overview supplies SQL-derived totals, SLA numerator/denominator and both independent rankings.
- GET /api/exceptions provides cursor-paged active findings with evidence references.
- GET /api/exceptions/[id] supplies normalized ERP, tracking chronology, billing, raw source text, contract and invoice cents, ledger items with formula/policy provenance, explanation and next action.
- GET /api/raw/[id] provides one scoped immutable occurrence, including conflict/quarantine evidence. All UUIDs belong to the current session.
- Missing normalized evidence is null or an empty array; acknowledge missing evidence explicitly. A zero-dollar conflict may reference its economic owner.
- Use only existing session-scoped services. Do not transmit email, expose raw tokens, or invent dates, amounts, recovery promises or customer identities.
- Distinguish contractual penalty estimates, disputable charges and modeled operating cost reserves; all policy inputs are synthetic.

## Observed reference baseline

Analysis window 2026-11-30 through 2026-12-30 UTC; 927 accepted normalized records, 11 open quarantine. 108 ledger items total 2,610,157 cents. Three individual findings are SS-0006, SS-0002 and SS-0013 SLA breaches. Each has ERP, tracking and invoice evidence in docs/evidence/phase-03-sql.json. Diagnose from detail responses and relevant raw evidence. Use the same ranked order and explicitly identify evidence limitations. The ranking of recovery fix groups is separate.

## Required next checks

Build grounded deterministic templates and diagnosis, verify evidence coverage for all ranked cases and missing/contradictory data, validate customer language and no invented values, exercise GET /api/exceptions/[id]/communications with scoped security and replay stability. Do not write CUSTOMER_HANDOVER.md. Hosted Supabase and deployed HTTP tests remain pending.
