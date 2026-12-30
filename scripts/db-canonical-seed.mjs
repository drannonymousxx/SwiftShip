import { createHash, randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";

const repo = new URL("../", import.meta.url);
const jsonFile = async (path) => JSON.parse(await readFile(new URL(path, repo), "utf8"));
const sha = (value) => createHash("sha256").update(value).digest();
export const CANONICAL_SESSION = "6c75564d-2cbf-4cfd-8f60-91891a0d6975";
const CANONICAL_BATCH = "4d3c5bb9-be57-48f8-8a6c-11d64f533c04";

const policyFields = `
  policy_version text, policy_origin text, effective_from timestamptz, effective_to timestamptz,
  billing_tolerance_floor_cents bigint, billing_tolerance_bps integer, stalled_after_seconds integer,
  stalled_handling_cents bigint, orphan_handling_cents bigint
`;

async function ensurePolicy(client, policy) {
  const input = [JSON.stringify(policy)];
  await client.query(`
    INSERT INTO swiftship.policy_versions (
      policy_version, policy_origin, effective_from, effective_to, billing_tolerance_floor_cents,
      billing_tolerance_bps, stalled_after_seconds, stalled_handling_cents, orphan_handling_cents
    )
    SELECT * FROM jsonb_to_record($1::jsonb) AS seed(${policyFields})
    ON CONFLICT DO NOTHING
  `, input);
  await client.query(`
    INSERT INTO swiftship.sla_policies (policy_version, tier, penalty_bps)
    SELECT $1::jsonb->>'policy_version', key::swiftship.customer_tier, value::integer
    FROM jsonb_each_text($1::jsonb->'sla_bps')
    ON CONFLICT DO NOTHING
  `, input);
  await client.query(`
    INSERT INTO swiftship.fx_rates (policy_version, currency, rate_to_usd)
    SELECT $1::jsonb->>'policy_version', key::swiftship.currency_code, value::numeric
    FROM jsonb_each_text($1::jsonb->'fx_rates')
    ON CONFLICT DO NOTHING
  `, input);

  // An explicit primary-key target lets an overlapping, differently keyed range fail.
  await client.query(`
    INSERT INTO swiftship.carrier_contracts (policy_version, carrier, tier, currency, expected_rate,
      effective_from, effective_to)
    SELECT $1::jsonb->>'policy_version', carrier, tier::swiftship.customer_tier,
      currency::swiftship.currency_code, expected_rate, ($1::jsonb->>'effective_from')::timestamptz,
      ($1::jsonb->>'effective_to')::timestamptz
    FROM jsonb_to_recordset($1::jsonb->'carrier_contracts') AS x(
      carrier text, tier text, currency text, expected_rate numeric)
    ON CONFLICT (policy_version, carrier, tier, effective_from) DO NOTHING
  `, input);

  const { rows: [check] } = await client.query(`
    SELECT to_jsonb(v) = to_jsonb(expected)
      AND ($1::jsonb->'sla_bps') = (
        SELECT jsonb_object_agg(tier, penalty_bps) FROM swiftship.sla_policies WHERE policy_version = v.policy_version
      )
      AND (SELECT jsonb_object_agg(key, value::numeric) FROM jsonb_each_text($1::jsonb->'fx_rates')) = (
        SELECT jsonb_object_agg(currency, rate_to_usd) FROM swiftship.fx_rates WHERE policy_version = v.policy_version
      )
      AND (SELECT jsonb_agg(to_jsonb(x) ORDER BY x.carrier, x.tier)
           FROM jsonb_to_recordset($1::jsonb->'carrier_contracts')
             AS x(carrier text, tier text, currency text, expected_rate numeric)) = (
        SELECT jsonb_agg(jsonb_build_object('carrier', carrier, 'tier', tier, 'currency', currency,
          'expected_rate', expected_rate) ORDER BY carrier, tier::text)
        FROM swiftship.carrier_contracts
        WHERE policy_version = v.policy_version AND effective_from = v.effective_from AND effective_to = v.effective_to
      )
      AND (SELECT count(*) FROM swiftship.carrier_contracts WHERE policy_version = v.policy_version)
        = jsonb_array_length($1::jsonb->'carrier_contracts') AS matches
    FROM swiftship.policy_versions AS v
    JOIN jsonb_to_record($1::jsonb) AS expected(${policyFields}) USING (policy_version)
  `, input);
  if (!check?.matches) throw new Error("Existing synthetic policy differs from its versioned fixture");
}

const projections = [
  {
    source: "erp",
    target: "orders",
    columns: "order_ref, customer_ref, tier, carrier, promised_start, promised_end, order_value, currency, contracted_rate, contracted_currency, status, cancelled_at, duplicate_of_order_ref",
    fields: `order_ref text, customer_ref text, tier swiftship.customer_tier, carrier text,
      promised_start timestamptz, promised_end timestamptz, order_value numeric, currency swiftship.currency_code,
      contracted_rate numeric, contracted_currency swiftship.currency_code, status swiftship.order_status,
      cancelled_at timestamptz, duplicate_of_order_ref text`,
  },
  {
    source: "tracking",
    target: "tracking_events",
    columns: "event_ref, order_ref, carrier, status, event_at",
    fields: "event_ref text, order_ref text, carrier text, status swiftship.tracking_status, event_at timestamptz",
  },
  {
    source: "billing",
    target: "invoices",
    columns: "invoice_ref, order_ref, carrier, billed_at, charge_ref, kind, amount, currency, applies_to_invoice_ref, duplicate_of_invoice_ref",
    fields: `invoice_ref text, order_ref text, carrier text, billed_at timestamptz, charge_ref text,
      kind swiftship.invoice_kind, amount numeric, currency swiftship.currency_code,
      applies_to_invoice_ref text, duplicate_of_invoice_ref text`,
  },
];

export async function seedPolicy(client) {
  await ensurePolicy(client, await jsonFile("data/seeds/canonical/policy.json"));
}

export async function seedCanonical(client, sessionId = CANONICAL_SESSION) {
  const manifestBytes = await readFile(new URL("data/seeds/manifest.json", repo));
  const manifest = JSON.parse(manifestBytes);
  const policy = await jsonFile("data/seeds/canonical/policy.json");
  const fingerprint = sha(manifestBytes);
  const occurrences = [];

  for (const [source, entry] of Object.entries(manifest.sources)) {
    const bytes = await readFile(new URL(entry.canonical_path, repo));
    if (sha(bytes).toString("hex") !== manifest.file_sha256[entry.canonical_path]) {
      throw new Error(`Canonical fixture hash mismatch for ${source}`);
    }
    for (const row of JSON.parse(bytes)) {
      const { available_at, ...normalized } = row;
      occurrences.push({
        source, source_ref: row[entry.identity], available_at, raw_text: JSON.stringify(row),
        normalized_digest_hex: sha(JSON.stringify(normalized)).toString("hex"),
      });
    }
  }

  await ensurePolicy(client, policy);
  await client.query(`
    INSERT INTO swiftship.demo_sessions
      (id, token_digest, expires_at, analysis_window_start, as_of, seed_version, policy_version)
    VALUES ($1, $2, clock_timestamp() + interval '24 hours', $3, $4, $5, $6)
    ON CONFLICT (id) DO NOTHING
  `, [sessionId, randomBytes(32), manifest.period_start, manifest.analysis_timestamp,
       manifest.seed_version, manifest.policy_version]);
  const { rowCount } = await client.query(`
    SELECT 1 FROM swiftship.demo_sessions
    WHERE id = $1 AND as_of = $2 AND analysis_window_start = $3 AND seed_version = $4 AND policy_version = $5
    FOR UPDATE
  `, [sessionId, manifest.analysis_timestamp, manifest.period_start, manifest.seed_version, manifest.policy_version]);
  if (!rowCount) throw new Error("Existing canonical session has a different analysis contract");

  const { rows: [existing] } = await client.query(`
    SELECT fingerprint FROM swiftship.ingestion_batches
    WHERE session_id = $1 AND id = $2 AND purpose = 'CANONICAL_BOOTSTRAP' AND status = 'COMPLETE'
  `, [sessionId, CANONICAL_BATCH]);

  if (existing && !existing.fingerprint.equals(fingerprint)) {
    throw new Error("Existing canonical batch has a different manifest hash");
  }
  if (!existing) {
    await client.query(`
      INSERT INTO swiftship.ingestion_batches
        (session_id, id, source, purpose, fingerprint, status, received, inserted, started_at, completed_at)
      VALUES ($1, $2, 'baseline', 'CANONICAL_BOOTSTRAP', $3, 'COMPLETE', $4, $4, statement_timestamp(), statement_timestamp())
    `, [sessionId, CANONICAL_BATCH, fingerprint, occurrences.length]);
    await client.query(`
      INSERT INTO swiftship.raw_records
        (session_id, batch_id, ordinal, source, source_ref, raw_text, parsed_payload, payload_digest,
         normalized_digest, available_at, outcome)
      SELECT $1, $2, n, (item->>'source')::swiftship.source_system, item->>'source_ref', item->>'raw_text',
         (item->>'raw_text')::jsonb, sha256(convert_to(item->>'raw_text', 'UTF8')),
         decode(item->>'normalized_digest_hex', 'hex'), (item->>'available_at')::timestamptz, 'INSERTED'
      FROM jsonb_array_elements($3::jsonb) WITH ORDINALITY AS entries(item, n)
    `, [sessionId, CANONICAL_BATCH, JSON.stringify(occurrences)]);

    for (const { source, target, columns, fields } of projections) {
      const received = source === "tracking" ? ", received_at" : "";
      const fromRaw = source === "tracking" ? ", r.received_at" : "";
      await client.query(`
        INSERT INTO swiftship.${target} (session_id, raw_id, ${columns}${received})
        SELECT r.session_id, r.id, x.*${fromRaw}
        FROM swiftship.raw_records AS r
        CROSS JOIN LATERAL jsonb_to_record(r.parsed_payload) AS x(${fields})
        WHERE r.session_id = $1 AND r.batch_id = $2 AND r.source = $3
      `, [sessionId, CANONICAL_BATCH, source]);
    }
    await client.query(`
      UPDATE swiftship.demo_sessions SET bootstrap_state = 'READY', snapshot_revision = snapshot_revision + 1
      WHERE id = $1
    `, [sessionId]);
  }

  const { rows: [counts] } = await client.query(`
    SELECT
      (SELECT count(*)::int FROM swiftship.orders WHERE session_id = $1) AS orders,
      (SELECT count(*)::int FROM swiftship.tracking_events WHERE session_id = $1) AS tracking_events,
      (SELECT count(*)::int FROM swiftship.invoices WHERE session_id = $1) AS invoices,
      (SELECT count(*)::int FROM swiftship.raw_records WHERE session_id = $1 AND batch_id = $2) AS raw_records
  `, [sessionId, CANONICAL_BATCH]);
  if (counts.orders !== manifest.sources.erp.expected_unique_readable ||
      counts.tracking_events !== manifest.sources.tracking.expected_unique_readable ||
      counts.invoices !== manifest.sources.billing.expected_unique_readable ||
      counts.raw_records !== occurrences.length) {
    throw new Error("Canonical test rows differ from the manifest");
  }
  return { created: !existing, counts };
}
