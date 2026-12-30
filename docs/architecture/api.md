# HTTP and service contract v1

The public shell exists in P00. The operations below are interfaces for later phases. Zod schemas in [lib/contracts](../../lib/contracts) define the wire fields. Route handlers run under the Node runtime and share server-only services with Server Components. The browser sends no scope identifier. JSON success replies use the stated DTO directly. Scope responses use Cache-Control: private, no-store; mutations check Origin before parsing. No open CORS policy.

| Method and path | Request | Success response | Ownership |
|---|---|---|---|
| POST /api/demo/session | no body | 200 DemoSession, with server-issued cookie | P02 lead/data |
| GET /api/overview | carrier, tier, type | 200 Overview | P03 finance |
| GET /api/exceptions | filters, optional q and page | 200 Page of ExceptionSummary | P03 finance |
| GET /api/exceptions/[id] | scoped UUID | 200 ExceptionDetail | P03 finance |
| GET /api/batches | page only | 200 Page of BatchResult | P02 data |
| POST /api/ingest | IngestBody, Idempotency-Key | 200 BatchResult | P02 data |
| GET /api/quarantine | page only | 200 Page of QuarantineSummary | P02 data |
| GET /api/quarantine/[id] | scoped UUID | 200 QuarantineRecord including original raw | P02 data |
| GET /api/exceptions/[id]/communications | scoped UUID | 200 Communications | P04 finance |
| POST /api/quarantine/[id]/replay | ReplayBody, Idempotency-Key | 200 Replay result, ACCEPTED or persisted REJECTED | P07 stretch |
| POST /api/demo/simulate | SimulateBody, Idempotency-Key | 200 BatchResult | P07 stretch |
| POST /api/exceptions/[id]/actions | ActionBody, Idempotency-Key | 200 AuditEvent | P07 stretch |
| GET /api/audit | page only | 200 Page of AuditEvent | P07 stretch |

- Filters are optional exact matches combined with AND. `UNKNOWN` is selectable carrier and tier. Omitted means all. Reject unknown and duplicate query keys. Type affects exception figures and lists but not SLA; quarantine is a session-wide open count. The overview's matched overcharge KPI is zero for a filter selecting another exception category. Show filters returned by SQL and label global populations.
- Page parameters are a decimal limit 1–100 (default 25) and opaque cursor. Exceptions sort impact descending, then ID ascending. Batches, quarantine and audit sort their timestamp descending, then ID ascending. Cursor binds endpoint/scope, filter identity and keyset tuple. A stale cursor after snapshot mutation returns 409 with restart guidance. Include nullable `nextCursor` and no fabricated count. No body or query can override session binding. Exceptions support q as a trimmed, case-insensitive literal substring of order reference; use parameterized search and bind q to the cursor. Quarantine list previews are bounded to 4096 characters per row and full raw text is retrieved only for one scoped record.
- Source references are nonblank trimmed case-sensitive business IDs; paths take internal UUIDs. ERP missing = null, tracking/billing missing = empty arrays, missing verified contractual amount = null. Sort events by event time then source reference. Use raw and typed normalized evidence side by side. Frontend formats values, chart scaling aside, without deriving financial totals.
- Upload input uses the JSON envelope and CSV/JSON content string. Bound wire bytes at 1 MiB during streaming (Content-Length is an early check only), 2,000 records and 16 KiB per data occurrence; the parser's entire unreadable document can be preserved as one bounded file-level quarantine occurrence. Preserve allowed original text. Malformed outer requests fail validation before ingestion. Tracking accepts JSON; ERP and billing accept JSON and CSV. Baseline and simulation resolve local fixed fixtures. Never fetch an external URL.
- Replays limit correction to source-specific allowlisted fields, with a 16 KiB JSON body. Each retry uses the same operation/key for the same body. Changed body under a reused key returns 409. Replay errors after storing an attempt are explicit `REJECTED` results.
- Action transitions: OPEN → DISPUTE_APPROVED, ESCALATED or RESOLVED; DISPUTE_APPROVED → ESCALATED or RESOLVED; ESCALATED → DISPUTE_APPROVED or RESOLVED; RESOLVED terminal. Dispute approval requires a disputable charge and active exception. Reasons required for every transition; no cash recovery inferred.
- Error envelope: stable code, safe message, correlation UUID and optional path/code issues without request values. HTTP 400 invalid input, 401 missing or expired demo session, 403 origin denied, 404 missing/out-of-scope, 409 state/key/cursor conflict, 413 size limit, 415 media type, 429 quota (Retry-After when known), 503 transient database failure, 500 unexpected. Bootstrap can be retried without a sign-in screen.
- MoneyCents uses exact integer strings. Timestamps are UTC ISO 8601, SQL returns bounded counts as JSON numbers, SLA rate as a two-decimal percentage string or null. Latest phase must verify each row against SQL, including blank and unknown partitions.
- Types and schemas can evolve only with lead review, paired consumer tests, and versioned migrations where applicable. Unit tests verify transport invariants; hosted behavior remains a separate acceptance gate.

## Phase 02 realized ingestion API

POST /api/demo/session creates a scope and imports all three approved files atomically, or resumes an existing valid scope. The bootstrap returns asOf, expiresAt and seedVersion. POST /api/ingest uses the existing ingestBodySchema and Idempotency-Key. It returns the BatchResult directly, plus startedAt and status COMPLETE and an Idempotent-Replay boolean response header. Exact content replay reuses the previous result even with a fresh key; a new key adds one request-audit row. A same-key different-content request returns 409.

GET /api/batches and GET /api/quarantine use signed keyset cursors bound to the session and snapshot revision. GET /api/quarantine/[id] returns the stored raw evidence with its exact validation issue. The additive GET /api/raw/[id] endpoint returns rawOccurrenceSchema (raw text, source/batch identity, ordinal, scope, disposition, receipt and SHA-256). All reads are scoped, no-store, and return 404 for out-of-scope record IDs. The Phase 02 implementation keeps correction/simulation endpoints reserved for stretch work.

## Phase 03 realized finance API

GET /api/overview, GET /api/exceptions and GET /api/exceptions/[id] are implemented through cookie-scoped read transactions. The overview adds optional SLA tier breakdown, tier/fix-group partitions and overcharge count under the existing schema. Signed list cursors bind scope, revision, filters and keyset. Details return source evidence, ledger provenance and recommended next investigation step. The same safe error envelope and no-store policy apply. Production HTTP tests validate the baseline totals, ranking, detail, invalid filter and cross-session denial. See [frontend handoff](../frontend-finance-handoff.md).

## Phase 04 realized communications API

GET /api/exceptions/[id]/communications returns Communications. It includes the scoped exceptionId, structured diagnosis, templates and grounding. The diagnosis is sourced from a single read-only PostgreSQL transaction with existing financial detail, current synthetic policy and separately attributed related exceptions. Templates are deterministic plain text, with role-based recipients and evidence references. Missing evidence is explicit and inappropriate templates are absent. The route has no mutation or mail delivery capability; existing safe 400, 401 and 404 responses and private no-store behavior apply. The frontend is responsible for safe text rendering and user-triggered copy/export only. [Phase 05 handoff](../phase-05-handoff.md).

## Phase 07 operational routes

| Method and path | Request and response |
|---|---|
| GET /api/quarantine/[id]/replay | Editable source fields and up to 100 scoped attempts, with original evidence still available at the existing quarantine route |
| POST /api/quarantine/[id]/replay | Scalar field patch; null removes a field. validateOnly returns the normalizer result without recording an attempt. Replay returns an accepted or retained rejected result |
| POST /api/demo/simulate | dirty-feed-v1. Returns the completed batch, added active exceptions, and before/after/delta cents from SQL |
| GET /api/exceptions/[id]/actions | Up to 100 scoped immutable audit events, newest first |
| POST /api/exceptions/[id]/actions | Action, reason and expectedStatus. Returns the committed audit event |

A bounded 16 KiB JSON request, same origin, demo cookie and Idempotency-Key apply to each workflow POST. Same key and same request return the existing result with Idempotent-Replay. A changed request using that key returns conflict. The action expectedStatus must match the persisted state to prevent two operators acting on the same stale version. All three operations share the existing per-session mutation quota. Simulation also allows up to five distinct requests per demo session. A new simulation key creates a separate deterministic set of source IDs.

A draft correction does not change state. Replay preserves the original raw occurrence and links its replacement, including rejected replacements. Failed replays leave the original item open without creating a second quarantine item. Exact duplicates replay safely without inserting a second normalized row. Source identities already readable in the original remain locked. Approved baseline or simulation corrections preserve documented synthetic availability. General uploads retain the time of receipt as their availability.
