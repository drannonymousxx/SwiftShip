import { describe, expect, it } from "vitest";

import { centsSchema, exposureSchema, filterSchema, listQuerySchema, utcSchema } from "@/lib/contracts/base";
import { actionBodySchema, ingestBodySchema, simulateBodySchema } from "@/lib/contracts/operations";

describe("Phase 00 wire contracts", () => {
  it("preserves integer cents beyond the JavaScript number range", () => {
    expect(centsSchema.parse("9007199254740993")).toBe("9007199254740993");
    expect(centsSchema.parse("-120")).toBe("-120");
    expect(centsSchema.safeParse(120).success).toBe(false);
    expect(centsSchema.safeParse("12.1").success).toBe(false);
    expect(exposureSchema.safeParse("-1").success).toBe(false);
  });

  it("uses UTC and rejects off-contract filters and session selectors", () => {
    expect(utcSchema.safeParse("2026-12-30T00:00:00Z").success).toBe(true);
    expect(utcSchema.safeParse("2026-12-30T05:30:00+05:30").success).toBe(false);
    expect(filterSchema.safeParse({ tier: "PLATINUM" }).success).toBe(false);
    expect(filterSchema.safeParse({ sessionId: "other-session" }).success).toBe(false);
  });

  it("bounds page sizes and rejects noncanonical encodings", () => {
    expect(listQuerySchema.parse({}).limit).toBe(25);
    expect(listQuerySchema.parse({ limit: "100" }).limit).toBe(100);
    for (const limit of ["", "0", "025", "101", "1.0"]) {
      expect(listQuerySchema.safeParse({ limit }).success).toBe(false);
    }
  });

  it("accepts a bounded source upload envelope without mistaking raw data for normalized rows", () => {
    expect(ingestBodySchema.safeParse({ mode: "baseline" }).success).toBe(true);
    expect(ingestBodySchema.safeParse({
      mode: "upload", source: "erp", format: "csv", content: "bad,record",
    }).success).toBe(true);
    expect(ingestBodySchema.safeParse({
      mode: "upload", source: "tracking", format: "xml", content: "<entry />",
    }).success).toBe(false);
  });

  it("requires an action reason and restricts simulation to a local scenario", () => {
    expect(actionBodySchema.safeParse({ action: "ESCALATE", reason: "  " }).success).toBe(false);
    expect(actionBodySchema.parse({ action: "ESCALATE", reason: " Carrier follow-up " }).reason)
      .toBe("Carrier follow-up");
    expect(simulateBodySchema.safeParse({ scenario: "dirty-feed-v1" }).success).toBe(true);
    expect(simulateBodySchema.safeParse({ scenario: "external-feed" }).success).toBe(false);
  });
});
