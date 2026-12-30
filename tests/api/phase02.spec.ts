import { expect, request, test, type APIRequestContext } from "@playwright/test";
import { createHash, randomBytes } from "node:crypto";
import pg from "pg";

import { batchSchema, demoSessionSchema, quarantineSchema, rawOccurrenceSchema } from "../../lib/contracts/operations";
import { overviewSchema,exceptionDetailSchema,exceptionSummarySchema,communicationsSchema } from "../../lib/contracts/reconciliation";
import { errorSchema } from "../../lib/contracts/base";

const origin = "http://127.0.0.1:3102";
const headers = { Origin: origin };
const baseline = { mode: "baseline" };
const context = () => request.newContext({ baseURL: origin, extraHTTPHeaders: headers });
const requestHeaders = (key: string) => ({ "Idempotency-Key": key });
const account = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL });
const issued = new Set<string>();
const contexts = new Set<APIRequestContext>();

async function client() {
  const value = await context();
  contexts.add(value);
  return value;
}
function hash(token: string) {
  return createHash("sha256").update(Buffer.from(token, "base64url")).digest("hex");
}

async function start(scope: APIRequestContext) {
  const response = await scope.post("/api/demo/session");
  expect(response.status()).toBe(200);
  const cookie = response.headers()["set-cookie"] ?? "";
  expect(cookie.includes("HttpOnly") && /samesite=lax/i.test(cookie)).toBe(true);
  expect(response.headers()["cache-control"]).toBe("private, no-store");
  const state = await scope.storageState();
  const value = state.cookies.find((c) => c.name === "swiftship_demo_local")?.value;
  if (!value) throw new Error("Cookie jar did not receive the demo capability");
  issued.add(hash(value));
  demoSessionSchema.parse(await response.json());
  return value;
}

test.afterEach(async () => {
  if (issued.size) {
    await account.query(`
      DELETE FROM swiftship.demo_sessions WHERE token_digest IN (
        SELECT decode(x,'hex') FROM unnest($1::text[]) x
      )
    `, [[...issued]]);
    issued.clear();
  }
  await Promise.all([...contexts].map((scope) => scope.dispose()));
  contexts.clear();
});

test.afterAll(async () => { await account.end(); });

test("real HTTP bootstrap, stable replay, scoped listings and original data", async () => {
  const a = await client();
  const b = await client();
  await start(a);
  await start(b);
  const overviewResponse = await a.get("/api/overview");
  expect(overviewResponse.status()).toBe(200);
  expect(overviewResponse.headers()["cache-control"]).toBe("private, no-store");
  const overview = overviewSchema.parse(await overviewResponse.json());
  expect(overview).toMatchObject({totalAtRiskCents:"2610157",overchargeCents:"919004",quarantineOpen:11});
  const listing = await a.get("/api/exceptions?limit=2");
  expect(listing.status()).toBe(200);
  const firstPage = await listing.json();
  expect(firstPage.items.map((item:unknown)=>exceptionSummarySchema.parse(item).id)).toEqual(overview.topExceptions.slice(0,2).map(item=>item.id));
  const lowPage = await (await a.get("/api/exceptions?sort=impact_asc&limit=2")).json();
  const lowCents=lowPage.items.map((item:unknown)=>BigInt(exceptionSummarySchema.parse(item).impactCents));
  expect(lowCents).toHaveLength(2);
  expect(lowCents[0]).toBe(0n);
  expect(lowCents[1]).toBeGreaterThanOrEqual(lowCents[0]);
  const lowNext = await a.get("/api/exceptions?sort=impact_asc&limit=2&cursor="+lowPage.nextCursor);
  expect(lowNext.status()).toBe(200);
  expect((await a.get("/api/exceptions?limit=2&cursor="+lowPage.nextCursor)).status()).toBe(400);
  const topId = overview.topExceptions[0]!.id;
  const financeDetail = await a.get("/api/exceptions/"+topId);
  expect(financeDetail.status()).toBe(200);
  expect(exceptionDetailSchema.parse(await financeDetail.json()).exception.id).toBe(topId);
  expect((await b.get("/api/exceptions/"+topId)).status()).toBe(404);
  const commsPath="/api/exceptions/"+topId+"/communications";
  const commsResponse=await a.get(commsPath);
  expect(commsResponse.status()).toBe(200);
  expect(commsResponse.headers()["cache-control"]).toBe("private, no-store");
  const comms=communicationsSchema.parse(await commsResponse.json());
  expect(comms.diagnosis.impactCents).toBe(overview.topExceptions[0]!.impactCents);
  expect(comms.templates.some(t=>t.kind==="CUSTOMER_UPDATE")).toBe(true);
  expect((await b.get(commsPath)).status()).toBe(404);
  const anonymous=await client();
  expect((await anonymous.get(commsPath)).status()).toBe(401);
  expect((await a.get("/api/exceptions/invalid/communications")).status()).toBe(400);
  expect((await a.post(commsPath)).status()).toBe(405);
  expect((await a.get("/api/overview?type=INVALID")).status()).toBe(400);
  const resumed = await a.post("/api/demo/session");
  expect(resumed.status()).toBe(200);
  expect(Boolean(resumed.headers()["set-cookie"])).toBe(false);

  const first = await a.post("/api/ingest", { headers: requestHeaders("api-replay-key-0001"), data: baseline });
  expect(first.status()).toBe(200);
  expect(first.headers()["idempotent-replay"]).toBe("true");
  const batch = batchSchema.parse(await first.json());
  expect(batch).toMatchObject({source:"baseline",received:941,inserted:927,quarantined:11,exactDuplicates:3,conflictingDuplicates:1});
  const repeated = await a.post("/api/ingest", { headers: requestHeaders("api-replay-key-0002"), data: baseline });
  expect(batchSchema.parse(await repeated.json())).toEqual(batch);

  const batchesA = await (await a.get("/api/batches")).json();
  const batchesB = await (await b.get("/api/batches")).json();
  expect(batchSchema.parse(batchesA.items[0]).sourceCounts?.map(row=>[row.source,row.received,row.inserted])).toEqual([["erp",132,128],["tracking",647,642],["billing",162,157]]);
  expect(batchesA.items.map((item: { batchId: string }) => item.batchId)).toEqual([batch.batchId]);
  expect(batchesB.items.map((item: { batchId: string }) => item.batchId)).not.toContain(batch.batchId);

  const queue = await (await a.get("/api/quarantine?limit=1")).json();
  const from = queue.items[0];
  expect(from.batchId).toBe(batch.batchId);
  expect(typeof queue.nextCursor).toBe("string");
  const next = await (await a.get("/api/quarantine?limit=1&cursor=" + queue.nextCursor)).json();
  expect(next.items[0].id).not.toBe(from.id);
  expect((await b.get("/api/quarantine?cursor=" + queue.nextCursor)).status()).toBe(400);
  expect((await b.get("/api/quarantine/" + from.id)).status()).toBe(404);
  expect((await b.get("/api/raw/" + from.rawId)).status()).toBe(404);
  const detail = quarantineSchema.parse(await (await a.get("/api/quarantine/" + from.id)).json());
  const raw = rawOccurrenceSchema.parse(await (await a.get("/api/raw/" + from.rawId)).json());
  expect(detail.raw).toBe(raw.raw);
  expect(raw.payloadSha256).toBe(createHash("sha256").update(raw.raw).digest("hex"));

  const trustedText = "Operator note: <status> & quoted text";
  const upload = await a.post("/api/ingest", {
    headers: requestHeaders("api-raw-literal-01"),
    data: {mode:"upload",source:"tracking",format:"json",content:JSON.stringify([
      {event_ref:"TRK-P02-HTTP",order_ref:"SS-HTTP-TEST",carrier:"ALDER_LINE",status:trustedText,event_at:"2026-12-29"},
    ])},
  });
  expect(upload.status()).toBe(200);
  expect(batchSchema.parse(await upload.json())).toMatchObject({received:1,inserted:0,quarantined:1});
  const updated = await (await a.get("/api/quarantine?limit=1")).json();
  const after = quarantineSchema.parse(await (await a.get("/api/quarantine/" + updated.items[0].id)).json());
  expect(JSON.parse(after.raw).status).toBe(trustedText);
  const stale = await a.get("/api/quarantine?cursor=" + queue.nextCursor);
  expect(stale.status()).toBe(409);
  expect(errorSchema.parse(await stale.json()).error.code).toBe("CONFLICT");
});

test("validates media, origin, size, session state, payload shape and mutation quotas", async () => {
  const empty = await client();
  const absent = await empty.post("/api/ingest", { headers: requestHeaders("api-no-session-0001"), data: baseline });
  expect(absent.status()).toBe(401);
  expect((await empty.get("/api/batches")).status()).toBe(401);
  const a = await client();
  const capability = await start(a);
  for (const [name, result, http, code] of [
    ["origin", await a.post("/api/ingest", { headers: {...requestHeaders("api-wrong-origin1"),Origin:"https://example.invalid"}, data: baseline }), 403, "ORIGIN_DENIED"],
    ["key", await a.post("/api/ingest", { data: baseline }), 400, "INVALID_INPUT"],
    ["source", await a.post("/api/ingest", { headers: requestHeaders("api-bad-source-01"), data: {mode:"upload",source:"other",format:"json",content:"[]"} }), 400, "INVALID_INPUT"],
    ["format", await a.post("/api/ingest", { headers: requestHeaders("api-bad-format-01"), data: {mode:"upload",source:"tracking",format:"csv",content:"event_ref\nTRK-1"} }), 415, "UNSUPPORTED_MEDIA_TYPE"],
    ["session selector", await a.post("/api/ingest", { headers: requestHeaders("api-no-override-01"), data: {...baseline,sessionId:"different"} }), 400, "INVALID_INPUT"],
    ["outer JSON", await a.post("/api/ingest", { headers: {...requestHeaders("api-invalid-json1"),"Content-Type":"application/json"}, data:"{" }), 400, "INVALID_INPUT"],
    ["media", await a.post("/api/ingest", { headers: {...requestHeaders("api-invalid-media"),"Content-Type":"text/plain"}, data:"{}" }), 415, "UNSUPPORTED_MEDIA_TYPE"],
    ["wire size", await a.post("/api/ingest", { headers: requestHeaders("api-too-much-data"), data:{mode:"upload",source:"erp",format:"csv",content:"a".repeat(1_048_576)} }), 413, "PAYLOAD_TOO_LARGE"],
    ["duplicate query", await a.get("/api/quarantine?limit=1&limit=2"), 400, "INVALID_INPUT"],
  ] as const) {
    expect(result.status(), name).toBe(http);
    expect(errorSchema.parse(await result.json()).error.code, name).toBe(code);
  }

  // Bootstrap uses one mutation. Eleven distinct replay keys consume the remaining minute allowance.
  for (let index = 1; index <= 11; index++) {
    const replay = await a.post("/api/ingest", {
      headers: requestHeaders("api-quota-replay-" + index), data: baseline,
    });
    expect(replay.status(), String(index)).toBe(200);
    expect(replay.headers()["idempotent-replay"]).toBe("true");
  }
  const limited = await a.post("/api/ingest", { headers: requestHeaders("api-quota-limited"), data: baseline });
  expect(limited.status()).toBe(429);
  expect(limited.headers()["retry-after"]).toBe("60");

  await account.query(`
    UPDATE swiftship.demo_sessions SET created_at=clock_timestamp()-interval '2 days',
      expires_at=clock_timestamp()-interval '1 minute'
    WHERE token_digest=decode($1,'hex')
  `, [hash(capability)]);
  expect((await a.get("/api/quarantine")).status()).toBe(401);
  const renewed = await start(a);
  expect(renewed === capability).toBe(false);
  // A syntactically valid but unissued cookie cannot resolve a scope.
  const invented = randomBytes(32).toString("base64url");
  await empty.storageState();
  const denied = await request.newContext({baseURL:origin,extraHTTPHeaders:{Cookie:"swiftship_demo_local=" + invented}});
  contexts.add(denied);
  expect((await denied.get("/api/batches")).status()).toBe(401);
});

test("returns a safe HTTP error and rolls back storage after a PostgreSQL failure", async () => {
  const a = await client();
  const capability = await start(a);
  await account.query(`
    CREATE FUNCTION swiftship.phase02_http_failure() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF NEW.status='COMPLETE' AND EXISTS (
        SELECT 1 FROM swiftship.invoices WHERE session_id=NEW.session_id AND invoice_ref='INV-P02-HTTP-FAIL'
      ) THEN RAISE EXCEPTION 'controlled private storage diagnostic'; END IF;
      RETURN NEW;
    END;
    $$;
    CREATE TRIGGER phase02_http_failure BEFORE UPDATE ON swiftship.ingestion_batches
      FOR EACH ROW EXECUTE FUNCTION swiftship.phase02_http_failure();
  `);
  try {
    const before = await account.query(`
      SELECT count(*)::int AS n FROM swiftship.raw_records r JOIN swiftship.demo_sessions s ON s.id=r.session_id
      WHERE s.token_digest=decode($1,'hex')
    `, [hash(capability)]);
    const result = await a.post("/api/ingest", {
      headers: requestHeaders("api-storage-failure01"),
      data: {mode:"upload",source:"billing",format:"json",content:JSON.stringify([{
        invoice_ref:"INV-P02-HTTP-FAIL",order_ref:"SS-HTTP-FAIL",carrier:"ALDER_LINE",
        billed_at:"2026-12-29",charge_ref:"CHG-HTTP-FAIL",kind:"CHARGE",currency:"USD",amount:"20.01"
      }])},
    });
    expect(result.status()).toBe(500);
    const responseText = await result.text();
    expect(errorSchema.parse(JSON.parse(responseText)).error.code).toBe("INTERNAL");
    expect(responseText).not.toContain("controlled private storage diagnostic");
    const after = await account.query(`
      SELECT count(*)::int AS n FROM swiftship.raw_records r JOIN swiftship.demo_sessions s ON s.id=r.session_id
      WHERE s.token_digest=decode($1,'hex')
    `, [hash(capability)]);
    expect(after.rows).toEqual(before.rows);
  } finally {
    await account.query("DROP TRIGGER phase02_http_failure ON swiftship.ingestion_batches; DROP FUNCTION swiftship.phase02_http_failure()");
  }
});
