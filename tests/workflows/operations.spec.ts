import { expect, request, test, type APIRequestContext } from "@playwright/test";
import { writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { pageSchema } from "../../lib/contracts/base";
import { auditSchema, quarantineSchema, quarantineSummarySchema, repairContextSchema, replaySchema,
  simulationSchema, validationSchema } from "../../lib/contracts/operations";
import { exceptionSummarySchema, overviewSchema } from "../../lib/contracts/reconciliation";

test("T32–T38 persist scoped repairs, simulation and audit through the real API", async ({ baseURL }, testInfo) => {
  const session = () => request.newContext({ baseURL, extraHTTPHeaders: { Origin: baseURL! } });
  const a = await session();
  const b = await session();
  const overview = async (client: APIRequestContext) => overviewSchema.parse(await (await client.get("/api/overview")).json());
  const post = (client: APIRequestContext, path: string, data: unknown, key = randomUUID()) =>
    client.post(path, { data, headers: { "Idempotency-Key": key } });
  try {
    for (const client of [a, b]) expect((await client.post("/api/demo/session")).status()).toBe(200);
    const baseline = await overview(a);
    const other = await overview(b);
    expect(baseline).toMatchObject({ totalAtRiskCents: "2610157", quarantineOpen: 11 });
    expect(other).toMatchObject({ totalAtRiskCents: "2610157", quarantineOpen: 11 });
    const listing = pageSchema(quarantineSummarySchema).parse(await (await a.get("/api/quarantine")).json());
    const target = listing.items.find(item => item.recordRef === "SS-BAD-CARRIER")!;
    expect(target.issue).toMatchObject({ code: "REQUIRED_FIELD", fieldPath: "carrier" });
    const record = "/api/quarantine/" + target.id;
    const path = record + "/replay";
    const original = quarantineSchema.parse(await (await a.get(record)).json());
    expect((await post(b, path, { correction: { carrier: "ALDER_LINE" } })).status()).toBe(404);
    expect((await post(a, path, { correction: { order_ref: "OTHER-ORDER" } })).status()).toBe(400);

    const bad = { correction: { carrier: "ALDER LINE" } };
    const preview = await post(a, path, { ...bad, validateOnly: true });
    expect(validationSchema.parse(await preview.json())).toMatchObject({ valid: false, issue: { fieldPath: "carrier" } });
    expect(repairContextSchema.parse(await (await a.get(path)).json()).attempts).toHaveLength(0);
    const failed = replaySchema.parse(await (await post(a, path, bad)).json());
    expect(failed).toMatchObject({ status: "REJECTED", issue: { fieldPath: "carrier" } });
    expect((await overview(a)).quarantineOpen).toBe(11);
    expect(quarantineSchema.parse(await (await a.get(record)).json())).toEqual(original);

    const key = randomUUID();
    const correction = { correction: { carrier: "ALDER_LINE" } };
    const attempts = await Promise.all([post(a, path, correction, key), post(a, path, correction, key)]);
    expect(attempts.map(result => result.status())).toEqual([200, 200]);
    expect(attempts.map(result => result.headers()["idempotent-replay"]).sort()).toEqual(["false", "true"]);
    const accepted = replaySchema.parse(await attempts[0]!.json());
    expect(accepted).toMatchObject({ status: "ACCEPTED", batch: { inserted: 1 } });
    expect(await attempts[1]!.json()).toEqual(accepted);
    expect((await post(a, path, bad, key)).status()).toBe(409);
    const corrected = quarantineSchema.parse(await (await a.get(record)).json());
    expect(corrected).toMatchObject({ raw: original.raw, rawId: original.rawId, status: "CORRECTED" });
    const repairHistory = repairContextSchema.parse(await (await a.get(path)).json()).attempts;
    expect(repairHistory.map(item => item.status)).toEqual(["ACCEPTED", "REJECTED"]);
    const repairedOverview = await overview(a);
    expect(repairedOverview.quarantineOpen).toBe(10);
    expect((await a.get("/api/raw/" + accepted.correctedRawId)).status()).toBe(200);
    expect((await b.get("/api/raw/" + accepted.correctedRawId)).status()).toBe(404);

    const simPath = "/api/demo/simulate";
    const simKey = randomUUID();
    const sim = { scenario: "dirty-feed-v1" };
    const simulation = simulationSchema.parse(await (await post(a, simPath, sim, simKey)).json());
    expect(simulation.batch).toMatchObject({
      source: "simulation", received: 6, inserted: 3, exactDuplicates: 1, conflictingDuplicates: 1, quarantined: 2,
      aliasMappings: [{ from: "promisedWindowEnd", to: "promised_end", count: 1 }],
    });
    expect(simulation.createdExceptions).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: "ORPHAN_CONFLICT", orderRef: expect.stringMatching(/-UNKNOWN$/) }),
    ]));
    expect(simulation.beforeCents).toBe(repairedOverview.totalAtRiskCents);
    const afterFeed = await overview(a);
    expect(simulation.afterCents).toBe(afterFeed.totalAtRiskCents);
    expect(afterFeed.quarantineOpen).toBe(12);
    const repeated = await post(a, simPath, sim, simKey);
    expect(repeated.headers()["idempotent-replay"]).toBe("true");
    expect(simulationSchema.parse(await repeated.json())).toEqual(simulation);

    const findings = pageSchema(exceptionSummarySchema).parse(await (await a.get("/api/exceptions?type=BILLING_OVERCHARGE")).json());
    const finding = findings.items.find(row => row.impactClasses.includes("DISPUTABLE_CHARGE") && row.impactCents !== "0")!;
    const actions = "/api/exceptions/" + finding.id + "/actions";
    const approve = { action: "APPROVE_DISPUTE", expectedStatus: "OPEN", reason: "Invoice and contract checked." };
    expect((await post(b, actions, approve)).status()).toBe(404);
    const actionKeys = [randomUUID(), randomUUID()];
    const concurrent = await Promise.all(actionKeys.map(id => post(a, actions, approve, id)));
    expect(concurrent.map(result => result.status()).sort()).toEqual([200, 409]);
    const winningIndex = concurrent.findIndex(result => result.status() === 200);
    const approval = auditSchema.parse(await concurrent[winningIndex]!.json());
    const repeatedApproval = await post(a, actions, approve, actionKeys[winningIndex]);
    expect(repeatedApproval.headers()["idempotent-replay"]).toBe("true");
    expect(await repeatedApproval.json()).toEqual(approval);
    for (const body of [
      { action: "ESCALATE", expectedStatus: "DISPUTE_APPROVED", reason: "Carrier review required." },
      { action: "MARK_RESOLVED", expectedStatus: "ESCALATED", reason: "Operational review completed." },
    ]) expect((await post(a, actions, body)).status()).toBe(200);
    expect((await post(a, actions, { ...approve, expectedStatus: "RESOLVED" })).status()).toBe(409);
    const audit = auditSchema.array().parse(await (await a.get(actions)).json());
    expect(audit.map(row => [row.previousStatus, row.status])).toEqual([
      ["ESCALATED", "RESOLVED"], ["DISPUTE_APPROVED", "ESCALATED"], ["OPEN", "DISPUTE_APPROVED"],
    ]);
    expect((await overview(a)).totalAtRiskCents).toBe(afterFeed.totalAtRiskCents);
    expect(await overview(b)).toEqual(other);
    await writeFile(testInfo.outputPath("operations.json"), JSON.stringify({
      baseline: { cents: baseline.totalAtRiskCents, quarantine: baseline.quarantineOpen },
      repaired: { cents: repairedOverview.totalAtRiskCents, quarantine: repairedOverview.quarantineOpen },
      targetRef: target.recordRef, failed, accepted, repairHistory, simulation, audit,
      afterActions: { cents: (await overview(a)).totalAtRiskCents },
      otherUnchanged: true,
      untouchedOverview: other,
    }, null, 2));
  } finally {
    await Promise.all([a.dispose(), b.dispose()]);
  }
});
