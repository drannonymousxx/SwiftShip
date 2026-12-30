# Database model, synthetic fixture and ingestion contracts

## Seed profile (proposed)
Deterministic generator, fixed RNG seed and as-of **2026-12-30T00:00:00Z**. Baseline 30-day window [2026-11-30T00:00:00Z, 2026-12-30T00:00:00Z]. Use synthetic carrier names and customer references. Generate at least 120 unique valid ERP order IDs, 600 unique valid tracking events and 150 unique valid invoice records, then append intentional malformed and repeated records. Report raw vs accepted unique counts; both should exceed rubric minimums. No real credentials/PII. Store manifest with generator version/seed, expected cases and checksum; fixtures included in repo. Dates as ISO UTC internally; documented supported date formats/time zones. Use fixed synthetic FX assumptions in SQL, not current rates. Include customer tier and promised window end, contracted charge, order value, actual delivery/cancellation status, carrier, refund/credit evidence.

## Logical schema (session scoped)
| Table | Minimum fields / invariants |
|---|---|
| demo_sessions | id, token_hash, created_at, expires_at, as_of, seed_version, bounded mutation counters |
| ingestion_batches | session_id, id, source, request_key, fingerprint, status, counts, alias_map, started_at, completed_at |
| raw_records | session, raw_id, batch, source, source_ref, payload_json/text, payload_hash, received_at, outcome; immutable |
| orders | session, order_id, customer_ref, tier, carrier, promised_start/end, order_value_original, currency, contracted_rate_original, status, duplicate_of_order_id nullable, raw_id |
| tracking_events | session, event_id unique, order_ref, carrier, status, event_at, ingested_at, raw_id; orphan-friendly reference, not mandatory FK to orders |
| invoices | session, invoice_id unique, order_ref, carrier, billed_at, currency, charge/credit original amounts, shipment_charge_ref, duplicate_of_invoice_id nullable, raw_id |
| carrier_contracts / policy_versions | session or immutable version, carrier, tier, rate rule, tolerance parameters, SLA penalty policy, effective window |
| fx_rates | immutable policy version, currency, exact numeric rate_to_usd, applicable demo window |
| quarantine | session, quarantine_id, raw_id, source, error_code, field_path, reason, current status, created_at, resolution/replay id |
| exceptions | session, stable exception_id, type, order_ref, carrier, tier, subtype, evidence references, detection clock, active condition + workflow status |
| financial_impacts | session, impact_key unique, exception_id, class, USD cents, formula/version, source refs, fix_group, explanation |
| action_audit | session, action_id, entity_id, actor (demo session), action, prior/new states, reason, idempotency_key, timestamp, outcome |
| replay_attempts | session, original quarantine_id/raw_id, corrected raw_id, validation outcome, exact reason, timestamp |

Composite scoped uniqueness/foreign keys where valid; orphan tracking and billing intentionally persist unmatched order_ref. Don't FK them to absent orders. Record invoices/credits and timestamps; explicitly distinguish exact duplicate webhook replays from distinct billable shipments/invoices with duplicate business references. Add indexes for session/order, event time, type/carrier/status, ledger aggregation.

## Mandatory fixture cases
| Fixture ID | Inputs | Expected outcome |
|---|---|---|
| F01 | repeated tracking event same ID + identical payload | One normalized event; duplicate outcome logged; replay no extra financial amount |
| F02 | same event ID + different payload | Retain conflicting raw record, exact conflict reason; deterministic rule, no overwrite |
| F03 | legitimate events received out of sequence | Timeline sorted event_at then stable event_id; delivery status uses defined chronology |
| F04 | ISO date, unambiguous DD/MM/YYYY supported explicitly, ISO offset; currency strings such as USD 1,234.50 and EUR 1.234,50 with explicit currency/locale | Normalize supported representations; ambiguous or invalid values quarantine |
| F05 | valid tracking and invoice records referencing unknown order | Persist accepted records, orphan exception; unsupported billing amount once |
| F06 | missing carrier, not resolvable through explicit mapping | Quarantine exact missing field |
| F07 | malformed date/amount or missing required key | Quarantine with code + field path; raw retained |
| F08 | delivered late Enterprise/Standard; undelivered past end; delivered on boundary | Correct SLA classification |
| F09 | invoice over tolerance, equal tolerance, cancelled shipment bill, distinct duplicate shipment bill | Correct money and subtype; no duplicated amounts |
| F10 | in transit with 48h exactly / >48h; delivered after gap | Strict stalled time rule |
| F11 | contradiction: delivery followed by transit, cancelled order with delivered evidence | Conflict, documented evidence; no inferred physical cause |
| F12 | credits/refund claims, repeated invoice ID, distinct duplicate charge reference | Net billed/credit semantics; exact replay not double count |
| F13 | baseline repeat same batch | Same normalized/exception/financial counts and cents, separate batch attempt audit allowed |
| F14 | simulation renamed ERP field "promisedWindowEnd" mapped to canonical promised_end | Alias recognized, mapping recorded; if conflict with canonical field quarantine |
| F15 | unsupported renamed field / both alias and canonical disagree | Quarantine exact schema ambiguity |
| F16 | unknown currency or ambiguous date | Quarantine rather than guess |

## Ingestion flow
1. Validate request type/size; store each raw occurrence before normalization (for unreadable entire file, persist safe raw representation or file-level quarantine + exact parser error).
2. Parse CSV/JSON; Zod schema, explicit date/status/currency normalization. Currency parse into exact decimal lexical representation, with declared currency. SQL conversion to USD cents per policy version.
3. Resolve allowed aliases; if canonical+alias conflict, quarantine. Normalize case/status only via supported maps. For ambiguous format, reject.
4. Use stable composite source keys and canonical payload hashes; within a transaction, exact duplicate is no-op normalized; if same ID differs, preserve conflict and quarantine or record conflict finding per policy.
5. Retain valid orphan inputs for reconciliation, not drop or quarantine merely because no ERP match.
6. Record batch counts by mutually exclusive outcome; ensure received = inserted + exact duplicates + quarantined (+ conflicting duplicates only if not included in quarantine; define once). Keep audit of conflict subtype separately without double counting outcome.
7. Trigger scoped reconciliation and record result. Failures are surfaced; no misleading success banner.

## Quarantine repair
Structured editor allows permitted fields and JSON preview. Original raw record immutable, correction creates new raw record with reference. Reuse original validator and transactional ingest, with unique idempotency key. Original quarantine only marked corrected after accepted replay; a rejected correction remains open with attempt reason. Replaying already accepted correction does not duplicate normalized rows or money. Test exact original preservation.

## Phase 01 fixture release

The delivered data is `swiftship-seed-v1`. The [dataset guide](data/README.md), [manifest](data/seeds/manifest.json) and [actual fault inputs](data/fixtures/fault-cases.json) specify raw counts, independently verified readable identities, ordinals and checksums. Read [the Phase 02 handoff](docs/phase-02-handoff.md) before writing the validator or hosted bootstrap. P01 loaded the canonical fixtures on PostgreSQL only for schema and relationship testing. Actual ingestion counts belong to P02.
