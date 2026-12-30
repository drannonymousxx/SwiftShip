import { z } from "zod";

export const sourceSchema = z.enum(["erp", "tracking", "billing"]);
export const tierSchema = z.enum(["ENTERPRISE", "STANDARD", "UNKNOWN"]);
export const exceptionTypeSchema = z.enum([
  "SLA_BREACH", "BILLING_OVERCHARGE", "STALLED_SHIPMENT", "ORPHAN_CONFLICT",
]);
export const statusSchema = z.enum(["OPEN", "DISPUTE_APPROVED", "ESCALATED", "RESOLVED"]);
export const impactClassSchema = z.enum([
  "CONTRACTUAL_PENALTY", "DISPUTABLE_CHARGE", "MODELED_OPERATING_COST",
]);
export const utcSchema = z.iso.datetime();
export const idSchema = z.uuid();
export const sourceRefSchema = z.string().min(1).max(128);
export const carrierSchema = z.string().regex(/^[A-Z0-9][A-Z0-9_-]{0,31}$/);
export const countSchema = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
export const centsSchema = z.string().regex(/^(?:0|-?[1-9]\d*)$/);
export const exposureSchema = z.string().regex(/^(?:0|[1-9]\d*)$/);
export const originalMoneySchema = z.strictObject({
  currency: z.enum(["USD", "EUR", "GBP"]),
  amount: z.string().regex(/^-?(?:0|[1-9]\d*)(?:\.\d{1,6})?$/),
});
export const filterSchema = z.strictObject({
  carrier: carrierSchema.optional(),
  tier: tierSchema.optional(),
  type: exceptionTypeSchema.optional(),
});
export const listQuerySchema = filterSchema.extend({
  limit: z.string().regex(/^[1-9]\d?$/).or(z.literal("100"))
    .transform(Number).optional().default(25),
  cursor: z.string().regex(/^[A-Za-z0-9_-]{1,512}$/).optional(),
});
export const exceptionListQuerySchema = listQuerySchema.extend({
  sort: z.enum(["impact_desc", "impact_asc"]).optional(),
  q: z.string().trim().min(1).max(128).optional(),
});

export const idempotencyKeySchema = z.string().regex(/^[A-Za-z0-9_-]{16,128}$/);

export const errorSchema = z.strictObject({
  error: z.strictObject({
    code: z.enum([
      "INVALID_INPUT", "PAYLOAD_TOO_LARGE", "UNSUPPORTED_MEDIA_TYPE", "SESSION_REQUIRED",
      "ORIGIN_DENIED", "NOT_FOUND", "CONFLICT", "RATE_LIMITED", "UNAVAILABLE", "INTERNAL",
    ]),
    message: z.string(),
    correlationId: idSchema,
    issues: z.array(z.strictObject({ path: z.string(), code: z.string() })).optional(),
  }),
});

export function pageSchema<Item extends z.ZodType>(item: Item) {
  return z.strictObject({ items: z.array(item), nextCursor: z.string().nullable() });
}

export type Source = z.infer<typeof sourceSchema>;
export type Filters = z.infer<typeof filterSchema>;
export type MoneyCents = z.infer<typeof centsSchema>;
export type ApiError = z.infer<typeof errorSchema>;
