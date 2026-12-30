import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";

import type { Source } from "@/lib/contracts/base";
import { digest } from "@/lib/db/scoped";
import type { Feed, Occurrence, RowIssue } from "./parse";
import { parseFeed } from "./parse";
import { normalize, readableIdentity } from "./normalize";
import { ServiceProblem } from "./problem";

type Outcome = "INSERTED" | "EXACT_DUPLICATE" | "CONFLICTING_DUPLICATE" | "QUARANTINED";

const tables = {
  erp: { table: "orders", key: "order_ref",
    fields: `order_ref text, customer_ref text, tier swiftship.customer_tier, carrier text,
      promised_start timestamptz, promised_end timestamptz, order_value numeric, currency swiftship.currency_code,
      contracted_rate numeric, contracted_currency swiftship.currency_code, status swiftship.order_status,
      cancelled_at timestamptz, duplicate_of_order_ref text` },
  tracking: { table: "tracking_events", key: "event_ref",
    fields: "event_ref text, order_ref text, carrier text, status swiftship.tracking_status, event_at timestamptz" },
  billing: { table: "invoices", key: "invoice_ref",
    fields: `invoice_ref text, order_ref text, carrier text, billed_at timestamptz, charge_ref text,
      kind swiftship.invoice_kind, amount numeric, currency swiftship.currency_code,
      applies_to_invoice_ref text, duplicate_of_invoice_ref text` },
} as const;

const conflictNames: Record<Source, string> = { erp: "ERP order", tracking: "tracking event", billing: "invoice" };

type Checked = {
  source: Source;
  occurrence: Occurrence;
  ordinal: number;
  file: boolean;
  normalized: ReturnType<typeof normalize>;
};

export function inspectFeeds(feeds: readonly Feed[], asOf: string) {
  const checked: Checked[] = [];
  for (const feed of feeds) {
    const parsed = parseFeed(feed);
    if (parsed.fileIssue && feeds.length > 1) throw new Error("Verified baseline file has invalid framing");
    for (const occurrence of parsed.rows) {
      checked.push({
        source: feed.source, occurrence,
        ordinal: parsed.fileIssue ? 0 : checked.length + 1, file: Boolean(parsed.fileIssue),
        normalized: normalize(feed.source, occurrence, feed.trustedFixture, asOf),
      });
    }
  }
  if (checked.length > 2_000) throw new ServiceProblem(413, "PAYLOAD_TOO_LARGE", "A batch may contain at most 2,000 records.");
  return checked;
}

async function priorIdentities(client: PoolClient, session: string, checked: readonly Checked[]) {
  const accepted = new Map<Source, Map<string, string>>();
  for (const source of Object.keys(tables) as Source[]) {
    const { table, key } = tables[source];
    const ids = checked.flatMap((record) => record.source === source && "row" in record.normalized
      ? [record.normalized.identity] : []);
    const map = new Map<string, string>();
    if (ids.length) {
      const { rows } = await client.query<{ identity: string; digest: string }>(`
        SELECT n.${key} AS identity, encode(r.normalized_digest, 'hex') AS digest
        FROM swiftship.${table} n JOIN swiftship.raw_records r ON (r.session_id,r.id)=(n.session_id,n.raw_id)
        WHERE n.session_id=$1 AND n.${key}=ANY($2::text[])
      `, [session, [...new Set(ids)]]);
      for (const row of rows) map.set(row.identity, row.digest);
    }
    accepted.set(source, map);
  }
  return accepted;
}

function safeParsedOccurrence(occurrence: Occurrence) {
  if (occurrence.issue || Object.entries(occurrence.fields).some(([key, value]) =>
    key.includes("\0") || !key.isWellFormed()
    || (typeof value === "string" && (value.includes("\0") || !value.isWellFormed())))) return null;
  return occurrence.fields;
}

export async function writeOccurrences(client: PoolClient, session: string, batch: string,
  checked: readonly Checked[], supersedesRawId?: string) {
  const accepted = await priorIdentities(client, session, checked);
  let inserted = 0;
  let exactDuplicates = 0;
  let conflictingDuplicates = 0;
  let quarantined = 0;
  let aliases = 0;

  const records = checked.map(({ source, occurrence, ordinal, file, normalized }) => {
    const rawId = randomUUID();
    let issue: RowIssue | null = null;
    let outcome: Outcome = "QUARANTINED";
    let normalizedHash: string | null = null;
    let identity = readableIdentity(source, occurrence);
    if ("row" in normalized) {
      identity = normalized.identity;
      const ordered = Object.fromEntries(Object.entries(normalized.row).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
      normalizedHash = digest(JSON.stringify(ordered)).toString("hex");
      const known = accepted.get(source)!;
      const previous = known.get(identity);
      if (previous === undefined) {
        known.set(identity, normalizedHash);
        outcome = "INSERTED";
        inserted++;
      } else if (previous === normalizedHash) {
        outcome = "EXACT_DUPLICATE";
        exactDuplicates++;
      } else {
        outcome = "CONFLICTING_DUPLICATE";
        conflictingDuplicates++;
        issue = { code: outcome, fieldPath: tables[source].key,
          reason: `Conflicting duplicate ${conflictNames[source]}. The accepted record is unchanged.` };
      }
      if (normalized.aliasApplied) aliases++;
    } else {
      issue = normalized;
    }
    if (issue) quarantined++;
    return {
      raw_id: rawId, ordinal, scope: file ? "FILE" : "RECORD", source, source_ref: identity,
      raw_text: occurrence.raw, normalized_hash: normalizedHash, outcome,
      parsed: safeParsedOccurrence(occurrence),
      available_at: "row" in normalized ? normalized.availableAt : null,
      normalized: outcome === "INSERTED" && "row" in normalized ? normalized.row : null,
      error_code: issue?.code ?? null, field_path: issue?.fieldPath ?? null, reason: issue?.reason ?? null,
    };
  });
  const data = JSON.stringify(records);

  await client.query(`
    INSERT INTO swiftship.raw_records (
      session_id,id,batch_id,ordinal,scope,source,source_ref,raw_text,parsed_payload,
      payload_digest,normalized_digest,available_at,received_at,processed_at,outcome,supersedes_raw_id
    )
    SELECT $1,x.raw_id,$2,x.ordinal,x.scope,x.source,x.source_ref,x.raw_text,x.parsed,
      sha256(convert_to(x.raw_text,'UTF8')),decode(x.normalized_hash,'hex'),
      coalesce(x.available_at,b.started_at),b.started_at,statement_timestamp(),x.outcome,$4
    FROM jsonb_to_recordset($3::jsonb) AS x(
      raw_id uuid, ordinal int, scope text, source swiftship.source_system, source_ref text,
      raw_text text, parsed jsonb, normalized_hash text, available_at timestamptz, outcome swiftship.raw_outcome
    ) JOIN swiftship.ingestion_batches b ON b.session_id=$1 AND b.id=$2
  `, [session, batch, data, supersedesRawId ?? null]);

  for (const [source, { table, fields }] of Object.entries(tables)) {
    if (!records.some((record) => record.source === source && record.normalized !== null)) continue;
    const rows = records.filter((record) => record.source === source && record.normalized !== null);
    const columns = fields.split(",").map((field) => field.trim().split(/\s+/)[0]).join(",");
    const receipt = source === "tracking" ? ",received_at" : "";
    const value = source === "tracking" ? ",r.received_at" : "";
    await client.query(`
      INSERT INTO swiftship.${table} (session_id,raw_id,${columns}${receipt})
      SELECT r.session_id,r.id,n.*${value}
      FROM jsonb_to_recordset($3::jsonb) AS x(raw_id uuid, normalized jsonb)
      JOIN swiftship.raw_records r ON r.session_id=$1 AND r.batch_id=$2 AND r.id=x.raw_id
      CROSS JOIN LATERAL jsonb_to_record(x.normalized) AS n(${fields})
    `, [session, batch, JSON.stringify(rows)]);
  }

  if (quarantined && !supersedesRawId) {
    await client.query(`
      INSERT INTO swiftship.quarantine (session_id,raw_id,source,raw_disposition,error_code,field_path,reason)
      SELECT r.session_id,r.id,r.source,r.outcome,x.error_code,x.field_path,x.reason
      FROM jsonb_to_recordset($3::jsonb) AS x(raw_id uuid,error_code text,field_path text,reason text)
      JOIN swiftship.raw_records r ON r.session_id=$1 AND r.batch_id=$2 AND r.id=x.raw_id
      WHERE x.error_code IS NOT NULL
    `, [session, batch, data]);
  }

  return {
    received: records.length, inserted, exactDuplicates, conflictingDuplicates, quarantined,
    occurrences: records,
    aliasMappings: aliases ? [{ from: "promisedWindowEnd", to: "promised_end", count: aliases }] : [],
  };
}
