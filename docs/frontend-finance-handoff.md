# Frontend finance handoff

The existing contracts in lib/contracts/base.ts and reconciliation.ts define all DTOs. The production route handlers are available on the Phase 03 branch.

| Method and route | Response |
|---|---|
| POST /api/demo/session | DemoSession, cookie set on first scope |
| GET /api/overview | Overview |
| GET /api/exceptions?limit=25 | Page of ExceptionSummary |
| GET /api/exceptions/[id] | ExceptionDetail |
| GET /api/raw/[id] | RawOccurrence |

All reads are no-store and cookie-scoped. Use credentials same-origin. A 401 requires session bootstrap; 404 indicates unavailable/out-of-scope; 409 indicates stale cursor and requires restart. Render error states with recovery controls.

Filters: carrier, tier, type combine by exact AND. UNKNOWN is a valid carrier/tier selection. Type affects amount charts and lists, not SLA population. Quarantine count is session-global. Lists also accept q (literal order-reference search), limit and opaque cursor. Sort impact descending then UUID ascending. Display returned filter state, source status and fixed analysis clock. Any filter reload resets cursor.

Monetary values are decimal integer-cent strings; format without floating conversion of authoritative amounts. Counts are numbers; SLA rate is a two-decimal string or null. Include both SLA numerator and denominator. Chart breakdowns by class, type, carrier, tier and fix group sum to totalAtRiskCents. Top fixes are recovery group totals with contributor IDs, top exceptions are individual findings. Use server ordering. Do not derive new totals in React or treat the modeled reserves as guaranteed recoveries.

The detail view includes ordered tracking, billing, raw text, missing ERP as null and financial impact provenance. Display original currencies with normalized cents, evidence links, policy version and explanations. Show appropriate absent-evidence states. Communications and workflow actions are reserved for later phases.

See docs/evidence/phase-03-sql.json for actual observed response examples. Design follows the approved UI/UX specification and installed design skills in Phase 05.
