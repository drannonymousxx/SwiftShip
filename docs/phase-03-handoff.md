# Phase 03 — financial engine handoff

## Verified input
Phase 02 loaded the actual three checked-in raw files into an initially empty session on real PostgreSQL 17.12. The baseline contains 128 ERP orders, 642 tracking events, 157 billing records, 941 raw occurrences, 11 open quarantine entries (one conflict), and 3 exact duplicate occurrences. Replaying the three files preserves all these counts; three new idempotency keys add only three request-audit entries. The exact session, batch IDs, fingerprints and SQL results are in [observed SQL evidence](evidence/phase-02-sql.json). Do not calculate business amounts before Phase 03.

## Setup
Use an isolated PostgreSQL database ending in _test with separate owner and runtime login credentials supplied privately in the process environment. Grant the runtime login membership in swiftship_runtime with SET privileges; it must not own the schema or bypass RLS.

```sh
npm ci
npm run db:migrate
npm run db:policy
npm run test:ingestion
```

The integration test creates fresh empty synthetic scopes. The HTTP bootstrap at POST /api/demo/session creates and seeds a scope atomically from the checksum-verified baseline. The endpoint returns the fixed analysis clock, expiration and seed version and issues an opaque HttpOnly cookie. Use DATABASE_URL for the restricted login, APP_ORIGIN for the canonical origin, and TEST_DATABASE_URL plus INGESTION_TEST_DATABASE_URL for independent database and HTTP verification. Never use db:seed as a substitute for messy feed ingestion.

## SQL relationships

- Schema swiftship. Join all operational rows by session_id; tracking_events.order_ref and invoices.order_ref intentionally have no mandatory ERP foreign key. Unmatched normalized source IDs are INV-ORPHAN-BILL, INV-ORPHAN-SHARED, TRK-ORPHAN-SHARED, TRK-ORPHAN-TRACK. Shared reference SS-ORPHAN-SHARED occurs in both feeds.
- orders contains promised_start, promised_end, tier, carrier, original order_value and currency, contracted_rate and contracted_currency (nullable for policy fallback), cancellation state and duplicate_of_order_ref.
- tracking_events stores event_at and received_at independently. Retrieve ORDER BY event_at, event_ref. The raw occurrence ordinal is arrival order. TRK-0007-05 has ordinal 32 and TRK-0007-02 ordinal 35, yet TRK-0007-02 occurs earlier in event time.
- invoices stores invoice_ref, order_ref, carrier, billed_at, charge_ref, kind, amount, currency, applies_to_invoice_ref and duplicate_of_invoice_ref. For example INV-0015-SECOND shares SHIP-0015 but has a distinct invoice identity and explicit duplicate relationship. CRD-0014 is a posted credit and CLM-0014 an unposted refund claim.
- Each normalized row points to the accepted original raw occurrence. Raw records contain the exact original lexical form, source reference, batch, ordinal, received_at, available_at, outcome and normalized_digest. Conflicting TRK-0001-02 remains in raw/quarantine; the first accepted status remains InTransit. Read the stored raw and source identity to detect contradictions.
- Policy swiftship-demo-v1 has fixed USD/EUR/GBP FX, tier basis points, tolerance floor/percentage and handling reserves. Use the session policy reference and raw_records.available_at to enforce the inclusive UTC analysis window 2026-11-30 to 2026-12-30. Trusted fixtures carry historical availability. Evaluator uploads receive server receipt availability and can lie beyond this fixed snapshot; do not silently treat them as historically available.
- Original values are numeric domains retaining up to six fractional digits. PostgreSQL owns FX conversion and exact cents; use ledger bigint per item, SQL numeric aggregation, and strings in DTOs. Keep USD conversion, rankings and allocation rules in [05_FINANCIAL_RULES.md](../05_FINANCIAL_RULES.md).
- financial_impacts is unique per session and impact_key; exception_evidence and impact_evidence use scoped FKs. Phase 03 must add authorized SQL write functions/grants for reconciliation and integrate the refresh into the ingestion transaction before success is committed. The current runtime role can read these tables.

## Integration and remaining checks
Implement all four types and the exact boundaries T11–T22 using source evidence. Preserve stable exception identities, workflow history and one impact owner per economic mechanism. Distinguish handling reserves from actual recovery. Re-run T07 with actual financial snapshots and compare cents across first ingestion and replay. Public hosted Supabase, TLS, and pooler tests remain release gates. Scope reads and writes through the service's transaction-local context. No Phase 03 financial engine has been implemented in Phase 02.
