# SwiftShip synthetic source feeds

The `swiftship-seed-v1` dataset covers the period from 2026-11-30T00:00:00Z through 2026-12-30T00:00:00Z, inclusive. The second timestamp is the fixed analysis cutoff. Python's standard-library generator uses seed `20261230`. Customer references, carrier names, contract terms and amounts are synthetic.

| Source | Messy input | Raw occurrences | Expected unique readable | Exact duplicates | Conflicting duplicates | Malformed | Orphan order references |
|---|---|---:|---:|---:|---:|---:|---|
| ERP | [erp-orders.csv](seeds/raw/erp-orders.csv) | 132 | 128 | 1 | 0 | 3 | 0 |
| Tracking | [tracking-webhooks.json](seeds/raw/tracking-webhooks.json) | 647 | 642 | 1 | 1 | 3 | 2 |
| Billing | [billing-invoices.csv](seeds/raw/billing-invoices.csv) | 162 | 157 | 1 | 0 | 4 | 2 |

The counts describe the fixtures. A raw occurrence can be readable and point to an unmatched order. In addition to the single exact invoice replay, the secondary invoice `INV-0015-SECOND` has its own identity and deliberately shares `SHIP-0015` with the primary charge. The separate canonical bootstrap loaded **927** rows across the three sources in PostgreSQL through a trusted test path. The [ingestion verification](../docs/evidence/phase-02.md) recorded 927 accepted rows and 11 quarantined occurrences from the messy feeds. One quarantine entry was a conflicting duplicate.

- [Manifest](seeds/manifest.json) records counts, distributions, seed versions, analysis period, raw paths, and SHA-256 for each generated data and fixture file. The manifest is reproducible and omits its own digest to avoid a circular hash.
- [Fault evidence](fixtures/fault-cases.json) points to actual 1-based record ordinals, source IDs, relevant field values and expected later behavior for F01–F16 and overlap. CSV ordinals omit the header.
- [Canonical data](seeds/canonical) holds typed JSON arrays for clean bootstrap and the only source of versioned policy values, [policy.json](seeds/canonical/policy.json).
- [Rename fixture](fixtures/erp-renamed-column.json) and [alias-error fixture](fixtures/erp-invalid-alias.json) are separate from the baseline. The [dirty-feed simulation](../docs/evidence/phase-07.md) exercises the renamed ERP column through the ingestion pipeline.

## Reproduce

```sh
npm run db:generate
npm run db:generate -- --check
npm run test:fixtures
```

Generation needs Python 3.11 or later and no external Python packages. The independent suite rerenders into a temporary directory, checks committed hashes, verifies the raw occurrence balance and validates case pointers, date and amount variants, invoice semantics and reconciliation boundaries. The [Phase 02 handoff](../docs/phase-02-handoff.md) defines the exact decoding and storage expectations.
