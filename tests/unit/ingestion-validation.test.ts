import { describe, expect, it } from "vitest";

import { normalize, utcKey } from "@/lib/ingestion/normalize";
import { parseFeed } from "@/lib/ingestion/parse";

const sample = '{"invoice_ref":"INV-NUM","order_ref":"SS-NUM","carrier":"ALDER_LINE","billed_at":"2026-12-28T00:00:00Z","charge_ref":"CHG-NUM","kind":"CHARGE","currency":"USD","amount":99999999999999.123456}';

describe("ingestion decoder invariants", () => {
  it("retains exact UTF-8 CSV occurrence boundaries across CRLF, quoting and multiline fields", () => {
    const header = "invoice_ref,order_ref\r\n";
    const first = '"INV-é","line\r\nbreak"\r\n';
    const second = "INV-2,SS-2";
    const result = parseFeed({ source: "billing", format: "csv", content: header + first + second });
    expect(result.rows.map((row) => row.raw)).toEqual([first, second]);
    expect(result.rows[0]?.fields).toEqual({ invoice_ref: "INV-é", order_ref: "line\r\nbreak" });
  });

  it("normalizes a JSON decimal from its exact lexical token without JavaScript rounding", () => {
    const row = parseFeed({ source: "billing", format: "json", content: "[" + sample + "]" }).rows[0]!;
    expect(row.raw).toBe(sample);
    expect(normalize("billing", row)).toMatchObject({ row: { amount: "99999999999999.123456" } });
    const invalid = parseFeed({ source: "billing", format: "json", content: "[" + sample.replace("99999999999999.123456", "1e3") + "]" }).rows[0]!;
    expect(normalize("billing", invalid)).toMatchObject({ code: "INVALID_AMOUNT", fieldPath: "amount" });
  });

  it("rejects duplicate JSON fields and invalid calendar rollover without losing original text", () => {
    const duplicate = sample.replace('"currency":"USD"', '"currency":"USD","currency":"GBP"');
    const row = parseFeed({ source: "billing", format: "json", content: "[" + duplicate + "]" }).rows[0]!;
    expect(row.raw).toBe(duplicate);
    expect(row.issue).toMatchObject({ code: "DUPLICATE_FIELD" });
    const invalid = parseFeed({ source: "billing", format: "json",
      content: "[" + sample.replace("2026-12-28T00:00:00Z", "2026-02-29T00:00:00Z") + "]" }).rows[0]!;
    expect(normalize("billing", invalid)).toMatchObject({ code: "INVALID_CALENDAR_DATE", fieldPath: "billed_at" });
    expect(utcKey("2026-12-28T00:00:00Z") < utcKey("2026-12-28T00:00:00.1Z")).toBe(true);
  });

  it("bounds occurrence counts and stores file-level Unicode failures reversibly", () => {
    expect(() => parseFeed({
      source: "tracking", format: "json", content: "[" + Array(2001).fill("{}").join(",") + "]",
    })).toThrow("2,000 records");
    const input = "order_ref\nA\0B";
    const parsed = parseFeed({ source: "erp", format: "csv", content: input });
    expect(parsed.fileIssue?.code).toBe("UNSUPPORTED_TEXT_ENCODING");
    expect(Buffer.from(parsed.rows[0]!.raw.split(":")[1]!, "base64").toString("utf16le")).toBe(input);
  });
});
