import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

import { seedCanonical } from "../../scripts/db-canonical-seed.mjs";
import { openDatabase } from "../../scripts/db-connect.mjs";

const relations = [
  "action_audit", "carrier_contracts", "demo_sessions", "exception_evidence", "exceptions",
  "financial_impacts", "fx_rates", "impact_evidence", "ingestion_batches", "invoices",
  "mutation_requests", "orders", "policy_versions", "quarantine", "raw_records",
  "replay_attempts", "sla_policies", "tracking_events",
];
const expected = { orders: 128, tracking_events: 642, invoices: 157, raw_records: 927 };

async function rejected(client, code, sql, args = []) {
  await client.query("SAVEPOINT expect_rejection");
  try {
    await assert.rejects(() => client.query(sql, args), { code });
  } finally {
    await client.query("ROLLBACK TO SAVEPOINT expect_rejection");
    await client.query("RELEASE SAVEPOINT expect_rejection");
  }
}

async function createRaw(client, session, batch, ordinal, ref, raw, original = null) {
  const { rows: [record] } = await client.query(`
    INSERT INTO swiftship.raw_records (
      session_id, batch_id, ordinal, source, source_ref, raw_text, payload_digest,
      available_at, outcome, supersedes_raw_id
    ) VALUES ($1, $2, $3, 'erp', $4, $5, sha256(convert_to($5, 'UTF8')),
      '2026-12-30T00:00:00Z', 'QUARANTINED', $6)
    RETURNING id
  `, [session, batch, ordinal, ref, raw, original]);
  return record.id;
}

test("Phase 01 PostgreSQL foundation", async (suite) => {
  const client = await openDatabase("TEST_DATABASE_URL");
  const first = randomUUID();
  const second = randomUUID();
  try {
    await client.query("BEGIN");
    await suite.test("catalog has all 18 relations, three base migrations, scoped constraints and indexes", async () => {
      const { rows: tables } = await client.query(`
        SELECT relname, relrowsecurity FROM pg_class
        WHERE relnamespace = 'swiftship'::regnamespace AND relkind = 'r'
        ORDER BY relname
      `);
      assert.deepEqual(tables.map((row) => row.relname), relations);
      assert.equal(tables.filter((row) => row.relrowsecurity).length, 14);
      const { rows: migrations } = await client.query("SELECT version, name FROM swiftship_meta.migrations ORDER BY version");
      assert.deepEqual(migrations.slice(0, 3).map((row) => row.version),
        ["20261230151000", "20261230151100", "20261230151200"]);
      const { rows: [{ missing }] } = await client.query(`
        SELECT array_agg(name) FILTER (WHERE to_regclass('swiftship.' || name) IS NULL) AS missing
        FROM unnest(ARRAY['demo_sessions_expiry_idx','orders_reporting_idx','tracking_events_timeline_idx',
          'invoices_charge_idx','quarantine_queue_idx','financial_impacts_fix_idx','action_audit_history_idx']) AS t(name)
      `);
      assert.equal(missing, null);
      const { rows: [{ count }] } = await client.query(`
        SELECT count(*)::int AS count FROM pg_constraint
        WHERE connamespace = 'swiftship'::regnamespace AND contype = 'f'
          AND pg_get_constraintdef(oid) LIKE 'FOREIGN KEY (session_id,%'
      `);
      assert.ok(count >= 20);
      const { rows: [{ server }] } = await client.query("SELECT current_setting('server_version') AS server");
      console.log(JSON.stringify({ server, relations: tables.length, rowSecured: 14, scopedForeignKeys: count, migrations }));
    });

    await suite.test("canonical bootstrap is repeatable and permits identical business IDs in separate sessions", async () => {
      assert.deepEqual(await seedCanonical(client, first), { created: true, counts: expected });
      assert.deepEqual(await seedCanonical(client, first), { created: false, counts: expected });
      assert.deepEqual(await seedCanonical(client, second), { created: true, counts: expected });
      await client.query("SET CONSTRAINTS ALL IMMEDIATE");
      const { rows } = await client.query(`
        SELECT id, session_id FROM swiftship.orders WHERE session_id = ANY($1::uuid[]) AND order_ref = 'SS-0001'
        ORDER BY session_id
      `, [[first, second]]);
      assert.equal(rows.length, 2);
      assert.notEqual(rows[0].id, rows[1].id);
      console.log(JSON.stringify({ canonicalPerSession: expected, independentScopes: rows.length }));
    });

    await suite.test("normalized ERP, tracking, and invoice identities reject duplicates", async () => {
      for (const [table, columns, ref] of [
        ["orders", "order_ref, customer_ref, tier, carrier, promised_end, order_value, currency, status", "order_ref"],
        ["tracking_events", "event_ref, order_ref, carrier, status, event_at", "event_ref"],
        ["invoices", "invoice_ref, order_ref, carrier, billed_at, charge_ref, kind, amount, currency", "invoice_ref"],
      ]) {
        await rejected(client, "23505", `
          INSERT INTO swiftship.${table} (session_id, raw_id, ${columns})
          SELECT session_id, raw_id, ${columns} FROM swiftship.${table}
          WHERE session_id = $1 ORDER BY ${ref} LIMIT 1
        `, [first]);
      }
    });

    await suite.test("cross-session and wrong-source provenance references are rejected", async () => {
      const { rows: [foreign] } = await client.query(`
        SELECT raw_id FROM swiftship.tracking_events WHERE session_id = $1 AND event_ref = 'TRK-0001-01'
      `, [second]);
      const { rows: [wrongKind] } = await client.query(`
        SELECT raw_id FROM swiftship.orders WHERE session_id = $1 AND order_ref = 'SS-0001'
      `, [first]);
      for (const rawId of [foreign.raw_id, wrongKind.raw_id]) {
        await rejected(client, "23503", `
          INSERT INTO swiftship.tracking_events (session_id, event_ref, order_ref, carrier, status, event_at, raw_id)
          VALUES ($1, 'TRK-DATABASE-TEST', 'SS-0001', 'ALDER_LINE', 'InTransit', '2026-12-28T00:00:00Z', $2)
        `, [first, rawId]);
      }
    });

    await suite.test("tracking and billing orphans remain readable with retained raw provenance", async () => {
      const { rows } = await client.query(`
        SELECT 'tracking' AS source, t.order_ref, r.raw_text, r.source_ref
          FROM swiftship.tracking_events t
          JOIN swiftship.raw_records r ON (r.session_id,r.id)=(t.session_id,t.raw_id)
          LEFT JOIN swiftship.orders o ON (o.session_id,o.order_ref)=(t.session_id,t.order_ref)
          WHERE t.session_id = $1 AND o.id IS NULL
        UNION ALL
        SELECT 'billing', i.order_ref, r.raw_text, r.source_ref
          FROM swiftship.invoices i
          JOIN swiftship.raw_records r ON (r.session_id,r.id)=(i.session_id,i.raw_id)
          LEFT JOIN swiftship.orders o ON (o.session_id,o.order_ref)=(i.session_id,i.order_ref)
          WHERE i.session_id = $1 AND o.id IS NULL
        ORDER BY source, order_ref
      `, [first]);
      assert.deepEqual(rows.map((row) => [row.source, row.order_ref]), [
        ["billing", "SS-ORPHAN-BILL"], ["billing", "SS-ORPHAN-SHARED"],
        ["tracking", "SS-ORPHAN-SHARED"], ["tracking", "SS-ORPHAN-TRACK"],
      ]);
      for (const row of rows) {
        const original = JSON.parse(row.raw_text);
        assert.equal(original.order_ref, row.order_ref);
        assert.equal(original.event_ref ?? original.invoice_ref, row.source_ref);
      }
      console.log(JSON.stringify({ orphanEvidence: rows.map(({ source, order_ref, source_ref }) =>
        ({ source, order_ref, source_ref })) }));
    });

    await suite.test("numeric keeps six places and rejects extra scale, invalid amounts and out-of-range values", async () => {
      const { rows: [amount] } = await client.query(`
        SELECT '99999999999999.123456'::swiftship.original_amount::text AS original,
          '9007199254740993'::bigint::text AS usd_cents, '1.10000000'::swiftship.fx_ratio::text AS fx
      `);
      assert.deepEqual(amount, { original: "99999999999999.123456", usd_cents: "9007199254740993", fx: "1.10000000" });
      for (const value of ["120.0000001", "100000000000000", "-0.01", "NaN", "Infinity"]) {
        await rejected(client, "23514", "SELECT $1::swiftship.original_amount", [value]);
      }
      await rejected(client, "22P02", "SELECT $1::swiftship.original_amount", ["12BB.99"]);
      const { rows: columns } = await client.query(`
        SELECT table_name, column_name, data_type, domain_name FROM information_schema.columns
        WHERE table_schema = 'swiftship' AND ((table_name = 'invoices' AND column_name = 'amount')
          OR (table_name = 'financial_impacts' AND column_name = 'usd_cents'))
        ORDER BY table_name
      `);
      assert.deepEqual(columns.map((row) => [row.column_name, row.data_type, row.domain_name]),
        [["usd_cents", "bigint", null], ["amount", "numeric", "original_amount"]]);
      console.log(JSON.stringify({ exactTypes: columns, precisionProbe: amount }));
    });

    await suite.test("contracts reject overlapping windows and distinct invoices share one charge reference", async () => {
      await rejected(client, "23P01", `
        INSERT INTO swiftship.carrier_contracts (
          policy_version, carrier, tier, currency, expected_rate, effective_from, effective_to)
        SELECT policy_version, carrier, tier, currency, expected_rate, effective_from + interval '1 day',
          effective_to FROM swiftship.carrier_contracts WHERE carrier = 'ALDER_LINE' LIMIT 1
      `);
      const { rows } = await client.query(`
        SELECT invoice_ref, duplicate_of_invoice_ref, charge_ref FROM swiftship.invoices
        WHERE session_id = $1 AND charge_ref = 'SHIP-0015' ORDER BY invoice_ref
      `, [first]);
      assert.deepEqual(rows, [
        { invoice_ref: "INV-0015", duplicate_of_invoice_ref: null, charge_ref: "SHIP-0015" },
        { invoice_ref: "INV-0015-SECOND", duplicate_of_invoice_ref: "INV-0015", charge_ref: "SHIP-0015" },
      ]);
    });

    await suite.test("quarantine stores original and replay provenance without accepting a rejected resolution", async () => {
      const { rows: [batch] } = await client.query(`
        INSERT INTO swiftship.ingestion_batches (session_id, source, fingerprint) VALUES ($1, 'erp',
          sha256(convert_to('quarantine storage test', 'UTF8'))) RETURNING id
      `, [first]);
      const original = '{"order_ref":"FIXTURE-QUARANTINE","promised_end":"31/02/2026"}';
      const rawId = await createRaw(client, first, batch.id, 1, "FIXTURE-QUARANTINE", original);
      const corrected = await createRaw(client, first, batch.id, 2, "FIXTURE-QUARANTINE",
        '{"order_ref":"FIXTURE-QUARANTINE","promised_end":"still invalid"}', rawId);
      const { rows: [quarantine] } = await client.query(`
        INSERT INTO swiftship.quarantine (session_id, raw_id, source, raw_disposition, error_code, field_path, reason)
        VALUES ($1, $2, 'erp', 'QUARANTINED', 'INVALID_DATE', 'promised_end', 'Date is not a valid calendar day')
        RETURNING id
      `, [first, rawId]);
      const replay = randomUUID();
      await client.query(`
        INSERT INTO swiftship.mutation_requests
          (session_id, operation, request_key, fingerprint, result_id, status)
        VALUES ($1, 'replay', 'test-replay-key-01', sha256('replay'), $2, 'REJECTED')
      `, [first, replay]);
      await client.query(`
        INSERT INTO swiftship.replay_attempts (session_id, id, quarantine_id, original_raw_id, corrected_raw_id,
          request_key, status, error_code, reason)
        VALUES ($1, $2, $3, $4, $5, 'test-replay-key-01', 'REJECTED', 'INVALID_DATE', 'Date is still invalid')
      `, [first, replay, quarantine.id, rawId, corrected]);
      await rejected(client, "23503", `
        UPDATE swiftship.quarantine SET status = 'CORRECTED', resolution_attempt_id = $1
        WHERE session_id = $2 AND id = $3
      `, [replay, first, quarantine.id]);
      await rejected(client, "23514", `
        UPDATE swiftship.ingestion_batches SET status = 'COMPLETE',
          completed_at = clock_timestamp(), received = 2, quarantined = 1
        WHERE session_id = $1 AND id = $2
      `, [first, batch.id]);
      const { rows: [stored] } = await client.query(`
        SELECT q.status, q.field_path, r.raw_text, a.status AS replay_status
          FROM swiftship.quarantine q JOIN swiftship.raw_records r ON (r.session_id,r.id)=(q.session_id,q.raw_id)
          JOIN swiftship.replay_attempts a ON (a.session_id,a.quarantine_id)=(q.session_id,q.id)
        WHERE q.session_id = $1 AND q.id = $2
      `, [first, quarantine.id]);
      assert.deepEqual(stored, { status: "OPEN", field_path: "promised_end", raw_text: original, replay_status: "REJECTED" });
    });

    await suite.test("ledger has one owner per impact key and all four exception types are representable", async () => {
      const { rows: [{ values }] } = await client.query("SELECT enum_range(NULL::swiftship.exception_type)::text[] AS values");
      assert.deepEqual(values, ["SLA_BREACH", "BILLING_OVERCHARGE", "STALLED_SHIPMENT", "ORPHAN_CONFLICT"]);
      const { rows } = await client.query(`
        INSERT INTO swiftship.exceptions (session_id, type, subtype, discriminator, order_ref, carrier, tier, detected_at)
        VALUES ($1, 'SLA_BREACH', 'storage-test', 'a', 'SS-0001', 'ALDER_LINE', 'STANDARD', '2026-12-30'),
               ($1, 'BILLING_OVERCHARGE', 'storage-test', 'b', 'SS-0001', 'ALDER_LINE', 'STANDARD', '2026-12-30')
        RETURNING id
      `, [first]);
      const query = `
        INSERT INTO swiftship.financial_impacts (session_id, impact_key, exception_id, class, usd_cents, policy_version,
          formula_key, fix_group, explanation)
        VALUES ($1, 'SYNTHETIC-STORAGE-KEY', $2, 'DISPUTABLE_CHARGE', 9007199254740993, 'swiftship-demo-v1',
          'storage-test', 'CONTRACT_BILLING', 'Precision probe, not a calculated loss')
        RETURNING usd_cents::text
      `;
      const { rows: [probe] } = await client.query(query, [first, rows[0].id]);
      assert.equal(probe.usd_cents, "9007199254740993");
      await rejected(client, "23505", query, [first, rows[1].id]);
      await rejected(client, "23503", query, [second, rows[0].id]);
    });

    await suite.test("runtime role is scoped, has no privileged flags, and cannot rewrite evidence or policies", async () => {
      const { rows: [flags] } = await client.query(`
        SELECT rolcanlogin, rolsuper, rolbypassrls, rolcreaterole, rolcreatedb, rolreplication,
          EXISTS (SELECT FROM pg_auth_members WHERE member = pg_roles.oid) AS has_parent_role
        FROM pg_roles WHERE rolname = 'swiftship_runtime'
      `);
      assert.ok(Object.values(flags).every((flag) => flag === false));
      await client.query("SET LOCAL ROLE swiftship_runtime");
      try {
        let count = (await client.query("SELECT count(*)::int AS n FROM swiftship.orders")).rows[0].n;
        assert.equal(count, 0);
        await client.query("SELECT set_config('swiftship.session_id', $1, true)", [first]);
        count = (await client.query("SELECT count(*)::int AS n FROM swiftship.orders")).rows[0].n;
        assert.equal(count, expected.orders);
        assert.equal((await client.query("SELECT count(*)::int AS n FROM swiftship.orders WHERE session_id = $1",
          [second])).rows[0].n, 0);
        await rejected(client, "42501", `
          INSERT INTO swiftship.mutation_requests (session_id, operation, request_key, fingerprint, result_id, status)
          VALUES ($1, 'ingest', 'scope-check-test', sha256('scope-check'), gen_random_uuid(), 'COMMITTED')
        `, [second]);
        await rejected(client, "42501", "UPDATE swiftship.raw_records SET raw_text = 'rewritten' WHERE session_id = $1",
          [first]);
        await rejected(client, "42501", "DELETE FROM swiftship.raw_records WHERE session_id = $1", [first]);
        await rejected(client, "42501", "UPDATE swiftship.fx_rates SET rate_to_usd = 5 WHERE currency = 'USD'");
        await rejected(client, "42501", "SELECT token_digest FROM swiftship.demo_sessions");
        await rejected(client, "42501", "SELECT version FROM swiftship_meta.migrations");
      } finally {
        await client.query("RESET ROLE");
      }
      console.log(JSON.stringify({ runtimeRoleFlags: flags, allowedOwnOrders: expected.orders, visibleForeignOrders: 0 }));
    });
  } finally {
    try {
      await client.query("ROLLBACK");
    } finally {
      await client.end();
    }
  }
});
