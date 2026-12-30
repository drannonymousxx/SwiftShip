# Phase 05 frontend handoff

## Scope and verified contracts

The Phase 04 branch adds a read-only deterministic diagnosis and communication API. Financial calculation, ingestion and existing read APIs remain unchanged. Use the confirmed Phase 03 and Phase 04 responses rather than generating financial summaries or communication drafts in React.

| Route | DTO |
|---|---|
| POST /api/demo/session | DemoSession, cookie bootstrap |
| GET /api/overview | Overview (SQL rankings and partitions) |
| GET /api/exceptions | Page of ExceptionSummary |
| GET /api/exceptions/[id] | ExceptionDetail |
| GET /api/exceptions/[id]/communications | Communications |
| GET /api/raw/[id] | RawOccurrence |

Read lib/contracts/reconciliation.ts for the exact Zod schemas. Communications has exceptionId, diagnosis, templates and grounding. The diagnosis includes the order and exception identities, category/subtype, impact classes, individual and order-level exposure, analysis time, promised/delivered/latest tracking timestamps, contracted/gross invoice cents, policy version, verified observation, concern, unknown cause, calculation, invoice comparison, recommended action, team, missing evidence, related exceptions, source references and typed evidence. Each template has kind, role-based recipient, subject, plain-text body and evidenceRefs. A template array can be empty for unsupported cases; never generate a substitute client-side.

## UI interaction

- On opening an exception from a server-ranked table, request its detail and communications independently using the same scoped ID; show loading and actionable error states independently. Discard stale responses on selection change.
- Render diagnosis observation, concern, unknown physical cause, exact calculation and next action clearly. Distinguish individual impact and order-level exposure. Use returned related exception IDs as navigation targets.
- Evidence references use rawId to request the scoped record; render sourceRef and UTC timestamps. Use plain text for every source value and message (React text nodes, never HTML injection).
- Display contracted/gross invoiced and normalized amounts in USD. Original currency amounts are explicit in sourceEvidence. Null indicates unavailable; zero is verified zero. Format cents without floating-point authority.
- Show VERIFIED grounding status and missing evidence list. Grounding means template values match the scoped evidence snapshot; it does not establish a real-world physical cause, recovery or approved payment.
- Present carrier and customer templates separately. Copy subject/body with a user-triggered clipboard action, or provide a plain-text download. Include role recipient as guidance, not an invented address. Show copy success/error with accessible live status. No mail-send controls.
- Use filters, pagination and error contracts already documented in docs/frontend-finance-handoff.md. 400 invalid request, 401 bootstrap required, 404 inaccessible or missing ID. GET reads use private no-store. Non-GET communications methods are unsupported.
- Surface access to both required drafts. Top SLA exceptions provide customer update. From billing list, obtain carrier dispute for a matched billable finding. No hardcoded IDs. The verified example is SS-0006's independent billing exception.
- Read installed design-taste-frontend and ui-ux-pro-max at start of Phase 05, plus the original product design specification and relevant motion/reference skills. Document visual decisions and verify real browser workflows across desktop and narrow screens.

## Verification and examples

Actual communications output from PostgreSQL is docs/evidence/phase-04-communications.json. The factual export is docs/evidence/phase-04-handover-facts.json. These are evidence from isolated synthetic scopes, not mock data or persistent UI IDs. The applicant personally authors CUSTOMER_HANDOVER.md.

Setup follows README and prior handoff. Run npm run test:communications using distinct owner/runtime URLs for a disposable database ending in _test. Run npm run test:ingestion:api against the production build for route capability, no-store and isolation. Run all Phase 00–04 regression checks before integration.
