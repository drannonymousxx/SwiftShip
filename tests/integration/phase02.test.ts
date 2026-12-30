import { readFile, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { digest, inSession, newToken } from "@/lib/db/scoped";
import { verifiedBaseline } from "@/lib/ingestion/fixtures";
import { listBatches, listQuarantine, quarantineDetail, rawDetail } from "@/lib/ingestion/read";
import { ingest } from "@/lib/ingestion/service";
import type { Feed } from "@/lib/ingestion/parse";

let admin: pg.Pool;
let runtime: pg.Pool;
const evidence: Record<string, unknown> = {};

beforeAll(async () => {
  const { TEST_DATABASE_URL: owner, INGESTION_TEST_DATABASE_URL: restricted } = process.env;
  if (!owner || !restricted) throw new Error("Set owner and restricted Phase 02 PostgreSQL test URLs");
  const db = new URL(owner);
  const other = new URL(restricted);
  if (db.hostname !== other.hostname || db.port !== other.port || db.pathname !== other.pathname ||
      !db.pathname.endsWith("_test") || db.username === other.username) {
    throw new Error("Use separate roles on the same isolated _test database");
  }
  admin = new pg.Pool({ connectionString: owner, connectionTimeoutMillis: 5000 });
  runtime = new pg.Pool({ connectionString: restricted, connectionTimeoutMillis: 5000 });
  const result = await admin.query("SELECT policy_version FROM swiftship.policy_versions WHERE policy_version='swiftship-demo-v1'");
  if (!result.rowCount) throw new Error("Load synthetic policy with npm run db:policy first");
});

afterAll(async () => {
  try {
    const target = process.env.SWIFTSHIP_PHASE02_EVIDENCE_FILE;
    if (target) await writeFile(target, JSON.stringify(evidence, null, 2) + "\n");
  } finally {
    await Promise.all([admin?.end(), runtime?.end()]);
  }
});

async function emptySession() {
  const id = randomUUID();
  const token = newToken();
  await admin.query(`
    INSERT INTO swiftship.demo_sessions (id,token_digest,expires_at,analysis_window_start,as_of,seed_version,policy_version,bootstrap_state)
    VALUES ($1,$2,clock_timestamp()+interval '24 hours','2026-11-30T00:00:00Z','2026-12-30T00:00:00Z','swiftship-seed-v1','swiftship-demo-v1','READY')
  `, [id, digest(Buffer.from(token, "base64url"))]);
  return { id, token };
}

async function counts(session: string) {
  const { rows: [row] } = await admin.query(`
    SELECT (SELECT count(*)::int FROM swiftship.orders WHERE session_id=$1) AS orders,
      (SELECT count(*)::int FROM swiftship.tracking_events WHERE session_id=$1) AS events,
      (SELECT count(*)::int FROM swiftship.invoices WHERE session_id=$1) AS invoices,
      (SELECT count(*)::int FROM swiftship.raw_records WHERE session_id=$1) AS raw,
      (SELECT count(*)::int FROM swiftship.quarantine WHERE session_id=$1 AND status='OPEN') AS open,
      (SELECT count(*)::int FROM swiftship.ingestion_batches WHERE session_id=$1) AS batches,
      (SELECT count(*)::int FROM swiftship.mutation_requests WHERE session_id=$1) AS requests
  `, [session]);
  return row;
}

const expected = {
  erp: [132, 128, 1, 0, 3],
  tracking: [647, 642, 1, 1, 4],
  billing: [162, 157, 1, 0, 4],
};
const full = { orders: 128, events: 642, invoices: 157, raw: 941, open: 11, batches: 3, requests: 3 };
const fresh = { orders: 0, events: 0, invoices: 0, raw: 0, open: 0, batches: 0, requests: 0 };
const event = {
  event_ref: "TRK-P02-EXAMPLE", order_ref: "SS-UNKNOWN", carrier: "ALDER_LINE",
  status: "InTransit", event_at: "2026-12-29T00:00:00Z",
};
const feedOf = (source: Feed["source"], rows: unknown[]): Feed => ({
  source, format: "json", content: JSON.stringify(rows),
});

async function checkedAliasFixture(file: string): Promise<Feed> {
  const manifest = JSON.parse(await readFile("data/seeds/manifest.json", "utf8"));
  const text = await readFile(file, "utf8");
  expect(digest(text).toString("hex")).toBe(manifest.file_sha256[file]);
  return { source: "erp", format: "json", content: text, trustedFixture: true };
}

describe("Phase 02 PostgreSQL ingestion acceptance", () => {
  it("imports the three actual messy files into an empty scope, accounts for every outcome, and safely replays", async () => {
    const session = await emptySession();
    const before = await counts(session.id);
    expect(before).toEqual(fresh);
    const feeds = await verifiedBaseline();
    const first = [];
    for (const feed of feeds) {
      const result = await ingest(runtime, session.token, "initial-feed-" + feed.source, [feed]);
      const b = result.batch;
      expect(result.replayed).toBe(false);
      expect([b.received, b.inserted, b.exactDuplicates, b.conflictingDuplicates, b.quarantined]).toEqual(expected[feed.source]);
      expect(b.received).toBe(b.inserted + b.exactDuplicates + b.quarantined);
      expect(b.status).toBe("COMPLETE");
      first.push({ ...b, sourceSha256: digest(feed.content).toString("hex") });
    }
    const after = await counts(session.id);
    expect(after).toEqual(full);

    const { rows: rejected } = await admin.query(`
      SELECT q.source,r.source_ref,q.error_code,q.field_path,q.reason,r.ordinal
      FROM swiftship.quarantine q JOIN swiftship.raw_records r ON (r.session_id,r.id)=(q.session_id,q.raw_id)
      WHERE q.session_id=$1 ORDER BY q.source,r.ordinal
    `, [session.id]);
    expect(rejected.map((r) => [r.source_ref,r.error_code,r.field_path])).toEqual([
      ["SS-BAD-CARRIER","REQUIRED_FIELD","carrier"], ["SS-BAD-DATE","INVALID_CALENDAR_DATE","promised_end"],
      ["SS-BAD-AMBIGUOUS","AMBIGUOUS_DATE","promised_end"], ["TRK-0001-02","CONFLICTING_DUPLICATE","event_ref"],
      ["TRK-BAD-DATE","INVALID_CALENDAR_DATE","event_at"], ["TRK-BAD-STATUS","UNSUPPORTED_VALUE","status"],
      ["TRK-BAD-ORDER","REQUIRED_FIELD","order_ref"], ["INV-BAD-AMOUNT","INVALID_AMOUNT","amount"],
      ["INV-BAD-CURRENCY","UNSUPPORTED_CURRENCY","currency"], ["INV-BAD-SCALE","UNSUPPORTED_PRECISION","amount"],
      ["INV-BAD-LOCALE","AMBIGUOUS_AMOUNT","amount"],
    ]);

    const { rows: chronology } = await admin.query(`
      SELECT t.event_ref,r.ordinal,t.event_at,t.received_at
      FROM swiftship.tracking_events t JOIN swiftship.raw_records r ON (r.session_id,r.id)=(t.session_id,t.raw_id)
      WHERE t.session_id=$1 AND t.event_ref IN ('TRK-0007-05','TRK-0007-02') ORDER BY t.event_at,t.event_ref
    `, [session.id]);
    expect(chronology.map((row) => row.event_ref)).toEqual(["TRK-0007-02", "TRK-0007-05"]);
    expect(chronology[1].ordinal).toBeLessThan(chronology[0].ordinal);
    expect(chronology.every((row) => row.received_at > row.event_at)).toBe(true);
    const { rows: original } = await admin.query(`
      SELECT t.status,r.outcome,r.raw_text
      FROM swiftship.tracking_events t JOIN swiftship.raw_records r ON (r.session_id,r.id)=(t.session_id,t.raw_id)
      WHERE t.session_id=$1 AND t.event_ref='TRK-0001-02'
    `, [session.id]);
    expect(original[0]).toMatchObject({status:"InTransit",outcome:"INSERTED"});
    expect(JSON.parse(original[0].raw_text).status).toBe("InTransit");

    const { rows: orphans } = await admin.query(`
      SELECT t.event_ref AS source_ref,t.order_ref FROM swiftship.tracking_events t
      LEFT JOIN swiftship.orders o ON (o.session_id,o.order_ref)=(t.session_id,t.order_ref)
      WHERE t.session_id=$1 AND o.id IS NULL
      UNION ALL
      SELECT i.invoice_ref,i.order_ref FROM swiftship.invoices i
      LEFT JOIN swiftship.orders o ON (o.session_id,o.order_ref)=(i.session_id,i.order_ref)
      WHERE i.session_id=$1 AND o.id IS NULL ORDER BY source_ref
    `, [session.id]);
    expect(orphans.map((row) => row.source_ref)).toEqual(
      ["INV-ORPHAN-BILL","INV-ORPHAN-SHARED","TRK-ORPHAN-SHARED","TRK-ORPHAN-TRACK"]);
    const { rows: monetary } = await admin.query(`
      SELECT invoice_ref,amount::text,currency,kind,charge_ref,applies_to_invoice_ref,duplicate_of_invoice_ref
      FROM swiftship.invoices WHERE session_id=$1 AND invoice_ref IN
        ('INV-0010','INV-0011','INV-0016','INV-0017','INV-0015-SECOND','CRD-0014','CLM-0014')
        ORDER BY invoice_ref
    `, [session.id]);
    expect(monetary.find((r) => r.invoice_ref === "INV-0016")).toMatchObject({amount:"1234.50",currency:"EUR"});
    expect(monetary.find((r) => r.invoice_ref === "INV-0017")).toMatchObject({amount:"1234.50",currency:"USD"});
    expect(monetary.find((r) => r.invoice_ref === "INV-0010").amount).toBe("1010.00");
    expect(monetary.find((r) => r.invoice_ref === "INV-0011").amount).toBe("1010.01");
    expect(monetary.find((r) => r.invoice_ref === "CRD-0014")).toMatchObject({kind:"POSTED_CREDIT",applies_to_invoice_ref:"INV-0014"});
    expect(monetary.find((r) => r.invoice_ref === "CLM-0014")).toMatchObject({kind:"REFUND_CLAIM",applies_to_invoice_ref:"INV-0014"});
    expect(monetary.find((r) => r.invoice_ref === "INV-0015-SECOND")).toMatchObject({charge_ref:"SHIP-0015",duplicate_of_invoice_ref:"INV-0015"});
    const { rows: dates } = await admin.query(`
      SELECT order_ref,promised_end FROM swiftship.orders
      WHERE session_id=$1 AND order_ref IN ('SS-0016','SS-0017') ORDER BY order_ref
    `, [session.id]);
    expect(dates[0].promised_end.toISOString()).toBe("2026-12-24T00:00:00.000Z");
    expect(dates[1].promised_end.toISOString()).toBe("2026-12-22T21:00:00.000Z");

    for (const feed of feeds) {
      const initial = first.find((r) => r.source === feed.source)!;
      const sameKey = await ingest(runtime, session.token, "initial-feed-" + feed.source, [feed]);
      const newKey = await ingest(runtime, session.token, "another-feed-" + feed.source, [feed]);
      expect(sameKey.replayed && newKey.replayed).toBe(true);
      expect(sameKey.batch.batchId).toBe(initial.batchId);
      expect(newKey.batch.batchId).toBe(initial.batchId);
    }
    const replay = await counts(session.id);
    expect(replay).toEqual({ ...full, requests: 6 });
    const { rows: audit } = await admin.query(`
      SELECT request_key,result_id FROM swiftship.mutation_requests WHERE session_id=$1 ORDER BY request_key
    `, [session.id]);
    const { rows: fingerprints } = await admin.query(`
      SELECT id,source,encode(fingerprint,'hex') AS batch_fingerprint
      FROM swiftship.ingestion_batches WHERE session_id=$1 ORDER BY source
    `, [session.id]);
    const { rows: boundaries } = await admin.query(`
      SELECT t.event_ref,t.status AS tracking_status,o.status AS erp_status,t.event_at,o.promised_end,
        extract(epoch FROM (s.as_of-t.event_at))::int AS seconds_since_event
      FROM swiftship.tracking_events t JOIN swiftship.orders o ON (o.session_id,o.order_ref)=(t.session_id,t.order_ref)
      JOIN swiftship.demo_sessions s ON s.id=t.session_id
      WHERE t.session_id=$1 AND t.event_ref IN (
        'TRK-0001-05','TRK-0002-05','TRK-0005-05','TRK-0006-05','TRK-0012-05','TRK-0013-04','TRK-0013-05'
      ) ORDER BY t.event_ref
    `, [session.id]);
    expect(boundaries[0].event_at).toEqual(boundaries[0].promised_end);
    expect(boundaries[1].event_at.getTime() - boundaries[1].promised_end.getTime()).toBe(1000);
    expect(boundaries[2].seconds_since_event).toBe(172800);
    expect(boundaries[3].seconds_since_event).toBe(172801);
    expect(boundaries[4]).toMatchObject({tracking_status:"Delivered",erp_status:"CANCELLED"});
    expect(boundaries.slice(5).map((row) => row.tracking_status)).toEqual(["Delivered","InTransit"]);
    evidence.acceptance = {acceptanceSession:session.id,before,after,replay,first,fingerprints,rejected,
      orphans,chronology,monetary,normalizedDates:dates,audit,boundaries};
  });

  it("applies the approved alias, rejects ambiguity and accepts canonical equivalence without inflating business rows", async () => {
    const session = await emptySession();
    const aliased = await checkedAliasFixture("data/fixtures/erp-renamed-column.json");
    const invalid = await checkedAliasFixture("data/fixtures/erp-invalid-alias.json");
    const good = await ingest(runtime, session.token, "json-alias-good-01", [aliased]);
    expect(good.batch.aliasMappings).toEqual([{from:"promisedWindowEnd",to:"promised_end",count:1}]);
    expect(good.batch.inserted).toBe(1);
    const bad = await ingest(runtime, session.token, "json-alias-bad-001", [invalid]);
    expect(bad.batch.quarantined).toBe(2);
    const equivalent = JSON.parse(aliased.content)[0];
    equivalent.promised_end = "2026-12-24T05:30:00+05:30";
    delete equivalent.promisedWindowEnd;
    const replay = await ingest(runtime, session.token, "json-alias-equiv01", [
      { ...feedOf("erp", [equivalent]), trustedFixture: true },
    ]);
    expect(replay.batch.exactDuplicates).toBe(1);
    expect(replay.batch.inserted).toBe(0);
    const page = await listQuarantine(runtime, session.token, {limit: 10});
    expect(page.items.map((row) => [row.recordRef,row.issue.code,row.issue.fieldPath])).toEqual(expect.arrayContaining([
      ["SIM-ERP-ALIAS-CONFLICT","ALIAS_CONFLICT","promisedWindowEnd"],
      ["SIM-ERP-UNSUPPORTED","UNSUPPORTED_FIELD","deliveryDeadline"],
    ]));
    evidence.aliases = { applied: good.batch.aliasMappings, rejected: page.items.map((row) => row.issue) };
  });

  it("retains whole-file failures and malformed sibling evidence without changing valid inputs", async () => {
    const session = await emptySession();
    for (const [key, feed, code] of [
      ["broken-json-file1",{source:"tracking",format:"json",content:'[{"event_ref":'}, "JSON_SYNTAX"],
      ["broken-csv-file01",{source:"erp",format:"csv",content:'order_ref,carrier\n"unterminated'}, "CSV_QUOTE_NOT_CLOSED"],
    ] as const) {
      const response = await ingest(runtime, session.token, key, [feed]);
      expect(response.batch).toMatchObject({received:1,quarantined:1,inserted:0});
      const page = await listQuarantine(runtime, session.token, {limit: 1});
      const row = await quarantineDetail(runtime, session.token, page.items[0]!.id);
      expect(row.raw).toBe(feed.content);
      expect(row.issue.code).toBe(code);
      expect(await rawDetail(runtime, session.token, row.rawId)).toMatchObject({scope:"FILE",ordinal:0,raw:feed.content});
    }
    const mixed = await ingest(runtime, session.token, "mixed-valid-sibling", [feedOf("tracking", [
      { ...event, order_ref: undefined }, { ...event, event_ref: "TRK-P02-SIBLING" },
    ])]);
    expect(mixed.batch).toMatchObject({received:2,inserted:1,quarantined:1});
  });

  it("serializes concurrent same-key and same-file submissions and rejects changed-payload key reuse", async () => {
    const session = await emptySession();
    const feed = feedOf("tracking", [event]);
    const responses = await Promise.all(["concurrent-phase02a","concurrent-phase02a","concurrent-phase02b"].map(
      (key) => ingest(runtime, session.token, key, [feed]),
    ));
    expect(new Set(responses.map((r) => r.batch.batchId)).size).toBe(1);
    expect(responses.filter((r) => !r.replayed)).toHaveLength(1);
    expect(await counts(session.id)).toEqual({...fresh,events:1,raw:1,batches:1,requests:2});
    await expect(ingest(runtime, session.token, "concurrent-phase02a", [feedOf("tracking", [{...event,status:"Delayed"}])]))
      .rejects.toMatchObject({status:409,code:"CONFLICT"});
  });

  it("rolls back raw, normalized, quarantine, batch, request and quota writes after a controlled database failure", async () => {
    const session = await emptySession();
    const before = await counts(session.id);
    await admin.query(`
      CREATE FUNCTION swiftship.phase02_test_storage_failure() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF NEW.status='COMPLETE' AND EXISTS (
          SELECT 1 FROM swiftship.invoices
          WHERE session_id=NEW.session_id AND invoice_ref='INV-P02-STORAGE-FAIL'
        ) THEN RAISE EXCEPTION 'test storage failure'; END IF;
        RETURN NEW;
      END;
      $$;
    `);
    try {
      await admin.query(`
        CREATE TRIGGER phase02_test_storage_failure BEFORE UPDATE ON swiftship.ingestion_batches
        FOR EACH ROW EXECUTE FUNCTION swiftship.phase02_test_storage_failure()
      `);
      const invoice = {
        order_ref:"SS-P02-ROLLBACK", carrier:"ALDER_LINE", billed_at:"2026-12-29", charge_ref:"CHG-P02",
        currency:"USD", amount:"20.01", kind:"CHARGE",
      };
      await expect(ingest(runtime, session.token, "storage-rollback-01", [feedOf("billing", [
        {...invoice,invoice_ref:"INV-P02-SIBLING"}, {...invoice,invoice_ref:"INV-P02-INVALID",amount:"bad"},
        {...invoice,invoice_ref:"INV-P02-STORAGE-FAIL"},
      ])])).rejects.toMatchObject({code:"P0001"});
      expect(await counts(session.id)).toEqual(before);
      const { rows: [state] } = await admin.query(
        "SELECT mutation_count,snapshot_revision::text FROM swiftship.demo_sessions WHERE id=$1", [session.id],
      );
      expect(state).toEqual({mutation_count:0,snapshot_revision:"0"});
      evidence.rollback = { before, after: await counts(session.id), sqlstate:"P0001", mutationState:state };
    } finally {
      await admin.query("DROP TRIGGER IF EXISTS phase02_test_storage_failure ON swiftship.ingestion_batches");
      await admin.query("DROP FUNCTION swiftship.phase02_test_storage_failure()");
    }
  });

  it("rejects scope changes, foreign evidence IDs and raw overwrites under the restricted login", async () => {
    const one = await emptySession();
    const two = await emptySession();
    await ingest(runtime, one.token, "scoped-malformed01", [feedOf("tracking", [{...event,carrier:""}])]);
    const page = await listQuarantine(runtime, one.token, {limit:1});
    const record = page.items[0]!;
    await expect(quarantineDetail(runtime, two.token, record.id)).rejects.toMatchObject({status:404});
    await expect(rawDetail(runtime, two.token, record.rawId)).rejects.toMatchObject({status:404});
    expect((await listBatches(runtime, two.token, {limit:10})).items).toEqual([]);
    await expect(listQuarantine(runtime, undefined, {limit:1})).rejects.toMatchObject({status:401});
    await expect(inSession(runtime, one.token, true, (client) =>
      client.query("UPDATE swiftship.raw_records SET raw_text='changed' WHERE id=$1", [record.rawId]),
    )).rejects.toMatchObject({code:"42501"});
    await inSession(runtime, one.token, true, async (client, scope) => {
      expect(scope.id).toBe(one.id);
      const result = await client.query("UPDATE swiftship.demo_sessions SET snapshot_revision=3 WHERE id=$1", [two.id]);
      expect(result.rowCount).toBe(0);
    });
    const detail = await rawDetail(runtime, one.token, record.rawId);
    expect(JSON.parse(detail.raw).carrier).toBe("");
    expect(detail.payloadSha256).toBe(digest(detail.raw).toString("hex"));
    evidence.scope = { foreignQuarantine:404, foreignRaw:404, foreignBatches:0, missingSession:401,
      rawUpdateSqlstate:"42501", ownRawDigestMatches:true };
  });
});
