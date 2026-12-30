# Architecture and immutable integration contracts (v1 proposed)

Lead integrator must verify and commit these before parallel implementation. Changes require a decision record, migration plan and corresponding integration test. One app; no separate production Python backend.

## Layers and ownership
- Next.js App Router: pages/server components + client controls; route handlers under app/api. SQL runs server-side only. No monetary calculation in JS (format only).
- TypeScript domain modules: parse CSV/JSON; Zod schemas; normalize supported fields/timestamps; preserve raw input; access server-scoped SQL functions. SQL handles FX conversion and authoritative money.
- PostgreSQL: raw/normalized tables, ingestion transaction RPC, reconciliation + financial views/functions, session-scoped data, audit operations. Supabase hosted DB. Use versioned migrations.
- Deterministic diagnosis/email templates: consume typed evidence DTOs from SQL and normalize display values, not re-estimate or invent.
- Test layers: pure TS validators, SQL/integration against real PostgreSQL, independent fixture expected amounts, Playwright browser acceptance.

## Stable conceptual data types
```ts
type Source = "erp" | "tracking" | "billing";
type ExceptionType = "SLA_BREACH" | "BILLING_OVERCHARGE" | "STALLED_SHIPMENT" | "ORPHAN_CONFLICT";
type Tier = "ENTERPRISE" | "STANDARD" | "UNKNOWN";
type Status = "OPEN" | "DISPUTE_APPROVED" | "ESCALATED" | "RESOLVED";
type ImpactClass = "CONTRACTUAL_PENALTY" | "DISPUTABLE_CHARGE" | "MODELED_OPERATING_COST";
type MoneyCents = string; // exact signed integer digits over JSON; no JS float math
type Filters = {carrier?: string; tier?: Tier; type?: ExceptionType};
type BatchResult = {
  batchId: string; received: number; inserted: number; exactDuplicates: number;
  conflictingDuplicates: number; quarantined: number; aliasMappings: string[];
  replayOf?: string; completedAt: string;
};
type ExceptionSummary = {
  id: string; type: ExceptionType; orderRef: string; orderId: string | null;
  carrier: string; tier: Tier; impactCents: MoneyCents; status: Status;
  impactClasses: ImpactClass[]; evidenceRefs: string[]; detectedAt: string;
};
```
Exact implementation naming may differ only after lead records it. Monetary values serialized as strings, counts as safe integers, dates ISO-8601 UTC, IDs strings. Never serialize PostgreSQL bigint as an unsafe Number. Chart visual coordinates may use display-only numeric approximations from safe bounded values; source cents and totals remain authoritative.

## HTTP / service contract (proposed)
| Method/path | Contract |
|---|---|
| POST /api/demo/session | Create/resume session; idempotent bootstrap of baseline seed; cookie; never accept caller-supplied session id |
| GET /api/overview?carrier=&tier=&type= | SQL KPI, breakdowns, rankings, as-of and filter semantics |
| GET /api/exceptions?... | Paginated list with stable sort + allowed filters |
| GET /api/exceptions/[id] | Scoped detailed ERP/tracking/billing/ledger/calculation evidence |
| GET /api/batches | Scoped batch counts, alias event, last successful batch |
| POST /api/ingest | Bounded supported source payload or seed replay; server validates, transactional RPC |
| GET /api/quarantine | Scoped retained raw records and exact reason |
| POST /api/quarantine/[id]/replay | S1 correction + idempotency key; same validator + RPC; original remains |
| POST /api/demo/simulate | S2 allowlisted input fixture, server-created batch, new synthetic identifiers per simulation, bounded rate |
| GET /api/exceptions/[id]/communications | Template(s) + source evidence links; no mail sending |
| POST /api/exceptions/[id]/actions | S3 allowed transition, reason, idempotency key; transaction/audit |
| GET /api/audit | S3 scoped history |

Server components may use shared server-only query services instead of duplicating HTTP calls. Validate every filter and action; return structured error with stable code, human message, correlation ID; no secrets, raw stack or unsafe inputs. Distinguish 400 validation, 404 scoped not found, 409 state/idempotency conflict, 429 bounded rate, 503 DB failure.

## Public-demo design
All dataset rows carry session scope, including primary/unique keys and foreign references. On first visit, atomically bootstrap deterministic seed for an unguessable session token (store hashed token or map securely to UUID; secret server cookie). Scope both reads and writes server-side; optional RLS defense-in-depth; if privileged service role used, it bypasses RLS so scope must be enforced explicitly or via restricted functions. Never leak service role into browser. No arbitrary cross-session selectors; independently test two incognito sessions and forged IDs. Use session-bound quotas/TTL and cleanup strategy without deleting active sessions unexpectedly. On restart, persisted rows and state stay in PostgreSQL. Explain demo expiration/reset, not real multi-tenant production compliance.

## Persistence / consistency
- Batch ingest atomic on storage failure; malformed items are retained in quarantine, not aborting valid siblings. Exact payload identity uses stable canonical hash plus source/entity id. Raw occurrence references retain batch provenance, but report unique normalized count separately.
- Reconciliation uses fixed dataset as_of timestamp and exact cents; upsert stable exception keys (session/type/order/subtype) and financial item keys. Preserve action history; when underlying condition changes store current presence/retired state without deleting audit.
- An action's state + audit entry commit in one transaction. Idempotency key scoped to session/action; same key different request conflicts.
- Reconciliation refresh after successful batch/replay, read snapshot coherent; document transaction/isolation/locking actually used.
- Environment variables documented in .env.example without values, secrets only server, no public service-role key.
