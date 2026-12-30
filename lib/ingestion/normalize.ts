import { z } from "zod";

import { carrierSchema, tierSchema, type Source } from "@/lib/contracts/base";
import type { Occurrence, RowIssue } from "./parse";

const currencySchema = z.enum(["USD", "EUR", "GBP"]);
const currencies = currencySchema.options;
type Currency = z.infer<typeof currencySchema>;
const states = z.enum(["OPEN", "FULFILLED", "CANCELLED"]);
const tracking = z.enum(["PickedUp", "InTransit", "Delayed", "OutForDelivery", "Delivered"]);
const billing = z.enum(["CHARGE", "POSTED_CREDIT", "REFUND_CLAIM"]);
export const identityField = { erp: "order_ref", tracking: "event_ref", billing: "invoice_ref" } as const;

type NormalizedRow = Readonly<Record<string, string | null>>;
export type Normalized = Readonly<{
  identity: string;
  row: NormalizedRow;
  availableAt: string | null;
  aliasApplied: boolean;
}>;

class InvalidField extends Error {
  constructor(readonly issue: RowIssue) { super(issue.reason); }
}

function invalid(code: string, fieldPath: string, reason: string): never {
  throw new InvalidField({ code, fieldPath, reason });
}

function value(record: Occurrence, field: string, required = true, numeric = false): string | null {
  const item = record.fields[field];
  if (item === null || item === undefined || (typeof item === "string" && !item.trim())) {
    if (required) invalid("REQUIRED_FIELD", field, field === "carrier" ? "Missing required carrier code." : `Missing required ${field}.`);
    return null;
  }
  if (typeof item !== "string" || (!numeric && record.numeric.has(field))) {
    invalid("INVALID_FIELD_TYPE", field, `${field} must be text${numeric ? " or a decimal number" : ""}.`);
  }
  if (!item.isWellFormed() || /\p{Cc}/u.test(item)) {
    invalid("INVALID_TEXT", field, `${field} contains unsupported control characters or Unicode.`);
  }
  return item.trim();
}

function requiredValue(record: Occurrence, field: string) {
  return value(record, field)!;
}

function reference(record: Occurrence, field: string, required = true) {
  const id = value(record, field, required);
  if (id && id.length > 128) invalid("INVALID_REFERENCE", field, `${field} must be at most 128 characters.`);
  return id;
}

export function readableIdentity(source: Source, record: Occurrence): string | null {
  try {
    return reference(record, identityField[source], false);
  } catch (error) {
    if (error instanceof InvalidField) return null;
    throw error;
  }
}

function timestamp(input: string, field: string): string {
  let text = input;
  const short = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  if (short) {
    const [, day, month, year] = short;
    if (Number(day) <= 12 && Number(day) >= 1 && Number(month) <= 12 && Number(month) >= 1) {
      invalid("AMBIGUOUS_DATE", field, "The date has no unambiguous day-first interpretation. Supply ISO 8601.");
    }
    text = `${year}-${month}-${day}`;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) text += "T00:00:00Z";
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})(?:\.(\d{1,6}))?(Z|[+-]\d{2}:\d{2})$/.exec(text);
  if (!match) invalid("INVALID_DATE_FORMAT", field, "Use ISO 8601 with an explicit offset or an unambiguous day-first date.");
  const [, date, time, digits = "", zone] = match;
  const wall = new Date(`${date}T${time}Z`);
  if (!date || date.startsWith("0000-") || !Number.isFinite(wall.getTime())
      || wall.toISOString().slice(0, 19) !== `${date}T${time}`) {
    invalid("INVALID_CALENDAR_DATE", field, "The date or time is outside the calendar.");
  }
  const offsetHour = Number(zone?.slice(1, 3));
  const offsetMinute = Number(zone?.slice(4, 6));
  if (zone !== "Z" && (offsetHour > 14 || offsetMinute > 59 || (offsetHour === 14 && offsetMinute !== 0))) {
    invalid("INVALID_DATE_FORMAT", field, "The UTC offset is outside the supported range.");
  }
  const utc = new Date(`${date}T${time}${zone}`).toISOString();
  if (!/^\d{4}-/.test(utc) || utc.startsWith("0000-")) invalid("INVALID_CALENDAR_DATE", field, "The resulting UTC year is outside range.");
  const fraction = digits.replace(/0+$/, "");
  return utc.slice(0, 19) + (fraction ? "." + fraction : "") + "Z";
}

function optionalTimestamp(record: Occurrence, field: string) {
  const input = value(record, field, false);
  return input ? timestamp(input, field) : null;
}

function currency(input: string, field: string): Currency {
  const parsed = currencySchema.safeParse(input.toUpperCase());
  if (!parsed.success) {
    const suffix = /^[A-Z]{3}$/.test(input) ? ` ${input}` : "";
    invalid("UNSUPPORTED_CURRENCY", field, `Unsupported currency${suffix}. Use ${currencies.join(", ")}.`);
  }
  return parsed.data;
}

function money(input: string, code: Currency, field: string) {
  const qualified = /^([A-Z]{3}) (.+)$/.exec(input);
  let decimal = input;
  if (qualified) {
    const [, prefix, formatted] = qualified;
    if (prefix !== code) invalid("CURRENCY_MISMATCH", field, "Amount currency prefix disagrees with the declared currency.");
    const locale = prefix === "EUR" ? /^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d+)?$/ : /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/;
    if (!formatted || !locale.test(formatted)) invalid("INVALID_AMOUNT", field, "Invalid grouping or decimal digits for the declared currency.");
    decimal = prefix === "EUR" ? formatted.replaceAll(".", "").replace(",", ".") : formatted.replaceAll(",", "");
  } else if (/^[\d.,]+$/.test(input) && input.includes(",")) {
    invalid("AMBIGUOUS_AMOUNT", field, "Grouped amounts require an explicit, matching currency prefix.");
  }
  const parts = /^(\d+)(?:\.(\d+))?$/.exec(decimal);
  if (!parts) invalid("INVALID_AMOUNT", field, "Use a nonnegative decimal amount without exponent notation.");
  const whole = parts[1]!.replace(/^0+(?=\d)/, "");
  const fraction = parts[2] ?? "";
  if (fraction.length > 6) invalid("UNSUPPORTED_PRECISION", field, "At most six decimal places are supported.");
  if (whole.length > 14) invalid("AMOUNT_OUT_OF_RANGE", field, "The amount exceeds the supported 14 integer digits.");
  return whole + "." + fraction.replace(/0+$/, "").padEnd(2, "0");
}

function enumValue<T extends string>(schema: z.ZodType<T>, input: string, field: string): T {
  const parsed = schema.safeParse(input);
  if (!parsed.success) invalid("UNSUPPORTED_VALUE", field, `Unsupported ${field} value.`);
  return parsed.data;
}

export const allowedFields = {
  erp: new Set(["order_ref", "customer_ref", "tier", "carrier", "promised_start", "promised_end",
    "promisedWindowEnd", "order_value", "currency", "contracted_rate", "contracted_currency",
    "status", "cancelled_at", "duplicate_of_order_ref", "available_at"]),
  tracking: new Set(["event_ref", "order_ref", "carrier", "status", "event_at", "available_at"]),
  billing: new Set(["invoice_ref", "order_ref", "carrier", "billed_at", "charge_ref", "kind", "amount",
    "currency", "applies_to_invoice_ref", "duplicate_of_invoice_ref", "available_at"]),
};

function erp(record: Occurrence, carrier: string, identity: string) {
  const promised = optionalTimestamp(record, "promised_end");
  const alias = optionalTimestamp(record, "promisedWindowEnd");
  if (promised && alias && promised !== alias) {
    invalid("ALIAS_CONFLICT", "promisedWindowEnd", "promisedWindowEnd disagrees with promised_end.");
  }
  if (!promised && !alias) invalid("REQUIRED_FIELD", "promised_end", "Missing required promised_end.");
  const end = promised ?? alias!;
  const start = optionalTimestamp(record, "promised_start");
  if (start && utcKey(start) > utcKey(end)) invalid("DATE_CONFLICT", "promised_start", "The window starts after promised_end.");
  const status = enumValue(states, requiredValue(record, "status").toUpperCase(), "status");
  const cancelled = optionalTimestamp(record, "cancelled_at");
  if (cancelled && status !== "CANCELLED") invalid("DATE_CONFLICT", "cancelled_at", "cancelled_at requires CANCELLED status.");
  const duplicate = reference(record, "duplicate_of_order_ref", false);
  if (duplicate === identity) invalid("REFERENCE_CONFLICT", "duplicate_of_order_ref", "An order cannot duplicate itself.");
  const originalCurrency = currency(requiredValue(record, "currency"), "currency");
  const rate = value(record, "contracted_rate", false, true);
  const rateCurrency = value(record, "contracted_currency", false);
  if (!rate && rateCurrency) invalid("FIELD_CONFLICT", "contracted_currency", "A contracted currency requires a rate.");
  const normalizedRateCurrency = rate ? currency(rateCurrency ?? originalCurrency, "contracted_currency") : null;
  return {
    aliasApplied: alias !== null,
    row: {
      order_ref: identity, customer_ref: reference(record, "customer_ref"), carrier,
      tier: enumValue(tierSchema, requiredValue(record, "tier").toUpperCase(), "tier"),
      promised_start: start, promised_end: end,
      order_value: money(value(record, "order_value", true, true)!, originalCurrency, "order_value"),
      currency: originalCurrency, contracted_rate: rate ? money(rate, normalizedRateCurrency!, "contracted_rate") : null,
      contracted_currency: normalizedRateCurrency, status, cancelled_at: cancelled, duplicate_of_order_ref: duplicate,
    },
  };
}

function billingRow(record: Occurrence, carrier: string, identity: string) {
  const kind = enumValue(billing, requiredValue(record, "kind").toUpperCase(), "kind");
  const target = reference(record, "applies_to_invoice_ref", false);
  const duplicate = reference(record, "duplicate_of_invoice_ref", false);
  if (target === identity || (target && kind === "CHARGE")) {
    invalid("REFERENCE_CONFLICT", "applies_to_invoice_ref", "Only a credit or claim may point to another invoice.");
  }
  if (duplicate === identity || (duplicate && kind !== "CHARGE")) {
    invalid("REFERENCE_CONFLICT", "duplicate_of_invoice_ref", "Only a charge may duplicate another invoice.");
  }
  const originalCurrency = currency(requiredValue(record, "currency"), "currency");
  return {
    invoice_ref: identity, order_ref: reference(record, "order_ref"), carrier,
    billed_at: timestamp(requiredValue(record, "billed_at"), "billed_at"),
    charge_ref: reference(record, "charge_ref"), kind, currency: originalCurrency,
    amount: money(value(record, "amount", true, true)!, originalCurrency, "amount"),
    applies_to_invoice_ref: target, duplicate_of_invoice_ref: duplicate,
  };
}

// Fixed-width microseconds make lexical timestamp comparisons chronological.
export function utcKey(iso: string) {
  const [second, fraction = ""] = iso.slice(0, -1).split(".");
  return `${second}.${fraction.padEnd(6, "0")}Z`;
}

export function normalize(source: Source, occurrence: Occurrence, trustedFixture = false,
  analysisCutoff?: string): Normalized | RowIssue {
  if (occurrence.issue) return occurrence.issue;
  try {
    for (const key of Object.keys(occurrence.fields)) {
      if (!allowedFields[source].has(key)) invalid("UNSUPPORTED_FIELD", safeFieldPath(key), "The source field is not supported.");
    }
    const identity = reference(occurrence, identityField[source])!;
    const rawCarrier = requiredValue(occurrence, "carrier");
    const carrier = enumValue(carrierSchema, rawCarrier.toUpperCase(), "carrier");
    const suppliedAvailability = optionalTimestamp(occurrence, "available_at");
    if (suppliedAvailability && !trustedFixture) {
      invalid("UNTRUSTED_AVAILABILITY", "available_at", "Only approved fixtures may supply historical availability.");
    }
    const erpResult = source === "erp" ? erp(occurrence, carrier, identity) : null;
    const row: NormalizedRow = erpResult?.row ?? (source === "tracking" ? {
      event_ref: identity, order_ref: reference(occurrence, "order_ref"), carrier,
      status: enumValue(tracking, requiredValue(occurrence, "status"), "status"),
      event_at: timestamp(requiredValue(occurrence, "event_at"), "event_at"),
    } : billingRow(occurrence, carrier, identity));
    const occurredAt = row.event_at ?? row.billed_at;
    if (trustedFixture && (!suppliedAvailability || (analysisCutoff && utcKey(suppliedAvailability) > utcKey(analysisCutoff))
        || (occurredAt && utcKey(suppliedAvailability) < utcKey(occurredAt)))) {
      invalid("DATE_CONFLICT", "available_at", "Fixture availability must be within the snapshot cutoff and follow the source event.");
    }
    return { identity, row, availableAt: suppliedAvailability, aliasApplied: erpResult?.aliasApplied ?? false };
  } catch (error) {
    if (error instanceof InvalidField) return error.issue;
    throw error;
  }
}

function safeFieldPath(key: string) {
  return /^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(key) ? key : "$";
}
