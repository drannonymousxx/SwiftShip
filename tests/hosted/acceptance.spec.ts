import { expect, request, test, type APIRequestContext } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { errorSchema, pageSchema } from "../../lib/contracts/base";
import { batchSchema, demoSessionSchema, quarantineSchema, quarantineSummarySchema, rawOccurrenceSchema } from "../../lib/contracts/operations";
import { communicationsSchema, exceptionDetailSchema, exceptionSummarySchema, overviewSchema } from "../../lib/contracts/reconciliation";

test("hosted HTTPS bootstrap, exact financial baseline, scoped evidence and replay", async ({ baseURL }) => {
  const makeSession = () => request.newContext({ baseURL, extraHTTPHeaders: { Origin: baseURL! }, maxRedirects: 0 });
  const [one, two] = await Promise.all([makeSession(), makeSession()]);
  async function start(client: APIRequestContext) {
    const before = Date.now();
    const response = await client.post("/api/demo/session");
    expect(response.status()).toBe(200);
    const header = response.headers()["set-cookie"] ?? "";
    expect(header).toMatch(/__Host-swiftship_demo=/);
    expect(header).toMatch(/;\s*Secure(?:;|$)/i);
    expect(header).toMatch(/;\s*HttpOnly(?:;|$)/i);
    expect(header).toMatch(/;\s*SameSite=Lax(?:;|$)/i);
    expect(header).toMatch(/;\s*Path=\/(?:;|$)/i);
    expect(header).not.toMatch(/;\s*Domain=/i);
    expect(response.headers()["cache-control"]).toBe("private, no-store");
    demoSessionSchema.parse(await response.json());
    return Date.now() - before;
  }

  try {
    const unsigned = await one.get("/api/overview");
    expect(unsigned.status()).toBe(401);
    expect(errorSchema.parse(await unsigned.json()).error.code).toBe("SESSION_REQUIRED");
    const foreignOrigin = await one.post("/api/demo/session", { headers: { Origin: "https://unrelated.invalid" } });
    expect(foreignOrigin.status()).toBe(403);
    expect(errorSchema.parse(await foreignOrigin.json()).error.code).toBe("ORIGIN_DENIED");
    const bootstrapMs = [await start(one), await start(two)];
    const overviewResponse = await one.get("/api/overview");
    expect(overviewResponse.status()).toBe(200);
    const overview = overviewSchema.parse(await overviewResponse.json());
    expect(overview).toMatchObject({ totalAtRiskCents: "2610157", overchargeCents: "919004", quarantineOpen: 11, sla: { eligible: 126, breached: 30, ratePercent: "23.81" } });
    for (const partition of [overview.byType, overview.byCarrier, overview.byClass]) {
      expect(partition.reduce((total, row) => total + BigInt(row.cents), 0n)).toBe(BigInt(overview.totalAtRiskCents));
    }

    const listing = await one.get("/api/exceptions?limit=5");
    expect(listing.status()).toBe(200);
    const listed = pageSchema(exceptionSummarySchema).parse(await listing.json());
    expect(listed.items.slice(0, 3).map(row => row.id)).toEqual(overview.topExceptions.map(row => row.id));
    expect(overview.topExceptions.map(row => row.orderRef)).toEqual(["SS-0006", "SS-0002", "SS-0013"]);
    for (const item of overview.topExceptions) {
      const path = "/api/exceptions/" + item.id;
      const detail = await one.get(path);
      expect(detail.status()).toBe(200);
      const source = exceptionDetailSchema.parse(await detail.json());
      expect(source).toMatchObject({ exception: { id: item.id }, erp: {} });
      expect(source.tracking.length).toBeGreaterThan(0);
      expect(source.billing.length).toBeGreaterThan(0);
      const communication = await one.get(path + "/communications");
      expect(communication.status()).toBe(200);
      const draft = communicationsSchema.parse(await communication.json());
      expect(draft.diagnosis).toMatchObject({ orderRef: item.orderRef, impactCents: item.impactCents, contractedCents: source.contractedCents, invoicedCents: source.invoicedCents });
      expect((await two.get(path)).status()).toBe(404);
      expect((await two.get(path + "/communications")).status()).toBe(404);
    }

    expect(overview.topFixes.map(({ key, cents }) => [key, cents])).toEqual([
      ["ENTERPRISE_SLA", "1025119"], ["CONTRACT_BILLING", "598261"], ["STANDARD_SLA", "503534"],
    ]);

    const batchesPath = "/api/batches";
    const beforeBatch = await one.get(batchesPath);
    expect(beforeBatch.status()).toBe(200);
    const batches = pageSchema(batchSchema).parse(await beforeBatch.json());
    expect(batches.items[0]).toMatchObject({ received: 941, inserted: 927, exactDuplicates: 3, conflictingDuplicates: 1, quarantined: 11 });
    const quarantineResponse = await one.get("/api/quarantine");
    expect(quarantineResponse.status()).toBe(200);
    const quarantine = pageSchema(quarantineSummarySchema).parse(await quarantineResponse.json());
    expect(quarantine.items).toHaveLength(11);
    const exemplar = quarantine.items[0]!;
    for (const [path, schema] of [["/api/quarantine/" + exemplar.id, quarantineSchema], ["/api/raw/" + exemplar.rawId, rawOccurrenceSchema]] as const) {
      const result = await one.get(path);
      expect(result.status()).toBe(200);
      schema.parse(await result.json());
      expect((await two.get(path)).status()).toBe(404);
    }

    const replay = await one.post("/api/ingest", { data: { mode: "baseline" }, headers: { "Idempotency-Key": randomUUID() } });
    expect(replay.status()).toBe(200);
    expect(replay.headers()["idempotent-replay"]).toBe("true");
    const baseline = batches.items[0]!;
    const { sourceCounts, ...batch } = baseline;
    expect(sourceCounts?.map(row => [row.source, row.received, row.inserted, row.quarantined])).toEqual([
      ["erp", 132, 128, 3], ["tracking", 647, 642, 4], ["billing", 162, 157, 4],
    ]);
    expect(batchSchema.parse(await replay.json())).toEqual(batch);
    expect(await (await one.get(batchesPath)).json()).toEqual(batches);
    expect(await (await one.get("/api/overview")).json()).toEqual(overview);
    expect(await (await one.get("/api/quarantine")).json()).toEqual(quarantine);
    const invalid = await one.get("/api/exceptions/invalid");
    expect(invalid.status()).toBe(400);
    expect(errorSchema.parse(await invalid.json()).error.code).toBe("INVALID_INPUT");
    const activePage = pageSchema(exceptionSummarySchema);
    const active = [];
    let cursor: string | null = null;
    do {
      const query = new URLSearchParams({ limit: "100" });
      if (cursor) query.set("cursor", cursor);
      const response = await one.get("/api/exceptions?" + query);
      expect(response.status()).toBe(200);
      const result = activePage.parse(await response.json());
      active.push(...result.items);
      cursor = result.nextCursor;
      expect(active.length).toBeLessThanOrEqual(108);
      if (cursor) expect(result.items.length).toBeGreaterThan(0);
    } while (cursor);
    expect(active).toHaveLength(108);
    expect(new Set(active.map(row => row.id)).size).toBe(108);
    const findings = [];
    for (let i = 0; i < active.length; i += 4) {
      const details = await Promise.all(active.slice(i, i + 4).map(async ({ id }) => {
        const response = await one.get("/api/exceptions/" + id);
        expect(response.status()).toBe(200);
        return exceptionDetailSchema.parse(await response.json());
      }));
      findings.push(...details.flatMap(({ exception, impacts }) => impacts.map(impact => ({
        impact_key: impact.key, type: exception.type, cents: impact.cents,
      }))));
    }
    expect(new Set(findings.map(row => row.impact_key)).size).toBe(findings.length);
    await writeFile(test.info().outputPath("hosted-finance.json"), JSON.stringify({ overview, findings }, null, 2));
    await test.info().attach("hosted-baseline", {
      body: JSON.stringify({ bootstrapMs, overview, batch: batches.items[0] }, null, 2),
      contentType: "application/json",
    });
  } finally {
    await Promise.all([one.dispose(), two.dispose()]);
  }
});
