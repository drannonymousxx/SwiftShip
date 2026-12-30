# Phase 06 integration handoff

| Route | Purpose |
|---|---|
| / | Public SwiftShip landing and live demo entry |
| /overview | SQL-backed KPIs, financial breakdowns, SLA and recovery priorities |
| /exceptions | Search, carrier/tier/type filters, server-side impact sorting and keyset pages |
| /exceptions/[id] | Scoped source investigation, financial diagnosis and communication drafts |
| /data-health | Ingestion history, source counts, baseline replay and quarantine with payload provenance |

Begin integration from the Phase 05 branch. Load the nine migrations and policy on the authorized deployment database. Configure the separate restricted runtime connection and canonical APP_ORIGIN. Public evaluators should open /overview directly in incognito and see a scoped anonymous synthetic session. This workflow passed locally on PostgreSQL, with public hosting acceptance reserved for Phase 06.

Preserve the existing Phase 00–04 API contracts. The Phase 05 additions are an optional sort parameter on GET /api/exceptions and optional sourceCounts on GET /api/batches. Existing descending cursors retain their signature scope. Source counts derive from stored occurrences, with conflicting duplicates included in quarantine counts.

Run the documented regression suite against the release candidate, including a live Chrome workflow against a real disposable copy of the deployment schema. Verify public app, repository, session isolation, exact figures, production logs and data freshness. The applicant owns the submitted customer handover. The structured inputs are in [Phase 04 factual evidence](evidence/phase-04-handover-facts.json). Local Phase 05 details are in [verification evidence](evidence/phase-05.md).
