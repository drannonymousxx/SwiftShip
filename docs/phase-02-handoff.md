# Phase 02 ingestion handoff

Phase 01 provides the database, synthetic feeds and database integration evidence for A1 and the fixture and storage parts of A2. Phase 02 owns actual ingestion, Zod boundary normalization, session creation, batch idempotency, read services, and quarantine behavior. Keep the app, money DTOs, API envelope and endpoint names from [the existing contract](architecture/api.md).

## Reproduce the foundation

1. Use Node 24.14.1, npm 11.11.0 and Python 3.11+. Run `npm ci`.
2. Create a dedicated empty PostgreSQL 17 database whose name ends in `_test`. Supply a private `TEST_DATABASE_URL` in process environment. The database administrator or migration identity must be able to create the private schemas, group role and `btree_gist` extension. Clear `DIRECT_DATABASE_URL` when validating the isolated database. [Setup instructions](../README.md)
3. Execute the commands below. No reset or application route is needed.

```sh
npm run db:migrate
npm run db:migrate
npm run db:generate -- --check
npm run test:fixtures
npm run db:seed
npm run db:seed
npm run test:integration
```

The second migration invocation should report zero applied and three already verified on a Phase 01 database. The second seed invocation should report `created:false` and the same fixture counts. The canonical seed session is reserved for this bootstrap. Use a fresh demo or integration session for parser tests. The test runner opens a PostgreSQL transaction and rolls back its data at the end. PostgreSQL 17.12 was used with native binaries on loopback. RLS and role checks executed with `SET LOCAL ROLE swiftship_runtime`. Hosted role provisioning, Supabase pooler and public-session authentication are separate gates.

## Source contracts

Use the raw files and checksum allowlist in [the manifest](../data/seeds/manifest.json). They are checked-in inputs. For uploads, use the existing JSON envelope. Tracking accepts a JSON array. ERP and billing accept CSV or JSON arrays, and the baseline uses CSV. Use an RFC 4180-capable CSV parser that retains an occurrence's original text, including quoting, delimiters and line breaks. Distinguish empty optional CSV values from lexical data. Preserve malformed file text as one bounded file-level quarantine occurrence where records cannot be recovered.

| Source | Natural key within session | Business fields |
|---|---|---|
| ERP | `order_ref` | Required customer_ref, tier, carrier, promised_end, order_value, currency, status. Optional promised_start, contracted_rate, contracted_currency, cancelled_at, duplicate_of_order_ref. If a rate is present and its currency is blank, use the declared ERP currency during normalization. A missing rate/currency remains null to permit policy fallback. |
| Tracking | `event_ref` | Required order_ref, carrier, status and event_at. JSON array order is arrival order. Statuses are PickedUp, InTransit, Delayed, OutForDelivery and Delivered. |
| Billing | `invoice_ref` | Required order_ref, carrier, billed_at, charge_ref, kind, amount and currency. Optional applies_to_invoice_ref for credits/claims and duplicate_of_invoice_ref for explicit separate duplicate charges. Kinds are CHARGE, POSTED_CREDIT and REFUND_CLAIM. |

- All baseline records include trusted fixture `available_at` independent of wall-clock receipt. Accept it only from the checked-in seed/simulation sources when constructing the historical demo snapshot. Assign availability server-side for evaluator uploads. Include neither availability nor transport metadata in the canonical normalized identity digest. Persist source event time separately from actual received_at.
- Normalize to UTC. The baseline intentionally varies ISO UTC, ISO offset, and unambiguous DD/MM/YYYY. Use midnight UTC for supported date-only inputs. With no trusted day-first profile, `03/12/2026` is ambiguous and quarantines. The versioned `promisedWindowEnd` alias resolves only when absent or equivalent to the canonical value. Both names disagreeing or an unknown rename produce a precise field error. No carrier guess.
- Use exact decimal strings from source tokens. Accept supported explicit currency forms, e.g. `EUR 1.234,50` and `USD 1,234.50`, only when the prefix agrees with the declared currency and grouping is valid. Reject ambiguous separators, `ZZZ`, invalid characters, scientific notation, excess precision and unsafe JavaScript numeric coercion. Credits remain nonnegative original magnitudes with an explicit kind. Track claims separately from posted credits.
- [Actual fault inputs](../data/fixtures/fault-cases.json) reference raw record ordinals. For `TRK-0001-01` the repeated occurrence is identical. `TRK-0001-02` is a conflict and must remain separate evidence. `SS-ORPHAN-SHARED` appears in tracking and billing with no ERP row. Preserve both as valid, with separate raw identities.

## Transactions and joins

1. Create or look up an opaque demo-session token through a narrow trusted entry point. Store only its digest. Begin a transaction, set `swiftship.session_id` with a parameterized `set_config(..., true)` from the resolved session UUID, lock that session, and enforce expiration and quotas. Keep all sessions, identities and joins scoped in SQL. Use the group privilege contract in [security.md](architecture/security.md). Bound the envelopes per the API contract.
2. Capture original occurrence bytes as UTF-8 text before discarding any data. A pure decoder can determine the proposed disposition in memory. Persist the complete raw occurrence with final disposition before conditionally inserting normalized rows within the same transaction. `raw_records.payload_digest` is SHA-256 of exact persisted UTF-8. The canonical digest must use stable field order and unambiguous normalized values. An otherwise readable duplicate has its own raw row. A differing payload with the same normalized key is `CONFLICTING_DUPLICATE`; keep the first row and add quarantine evidence. No update or delete is granted on raw storage.
3. Use `ingestion_batches` with scoped unique identities. `received = inserted + exact_duplicates + quarantined` on completion. `conflicting_duplicates` is a subset of quarantined. `mutation_requests` records the per-operation idempotency key, payload fingerprint and result ID. The same request key with a different fingerprint is a conflict. A different key may record another attempt and raw occurrences while leaving normalized identities unchanged. Update snapshot_revision once if paginated results can change.
4. Use the database's generated provenance discriminators on normalized inserts and its composite foreign keys. Do not supply generated columns. Use `raw_records.ordinal = 0, scope = FILE` for unreadable documents, or a positive ordinal with RECORD scope. Scope tracking and invoice joins by session and source order_ref; these source references deliberately have no mandatory ERP FK. Credit and duplicate invoice targets are similarly retained as source references.
5. A quarantined row references a raw occurrence with QUARANTINED or CONFLICTING_DUPLICATE. Record exact error code, field path and readable reason. Replay infrastructure preserves the original, a separately stored correction with a same-session backlink, and an accepted or rejected attempt. The editor and operational replay endpoint are later stretch work. Modelled workflow state must never erase evidence.

## Phase 02 acceptance still required

- T02–T06: prove duplicate replay, conflict, out-of-order chronology, supported decimal/date conversion and orphan retention through the real parser. The foundation verifies the inputs and storage constraints.
- T07–T10: run the same messy batch twice, compare actual accepted and raw counts, check exact quarantine reasons and malformed file preservation, and prove rollback on storage failure. Re-check financial invariance when Phase 03 exists.
- Implement scoped bootstrap, stable idempotency responses, no-store reads, bounded raw inputs and validation errors. Check independent cookie jars, expiry and server-side scope binding. The tested group role does not by itself authenticate the caller.
- Use Phase 03 SQL after ingestion to compute USD, ledger ownership and rankings. Phase 01 used precision probes and source facts only.
