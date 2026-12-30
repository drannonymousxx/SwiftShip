import { z } from "zod";
import {
  carrierSchema, centsSchema, countSchema, exceptionTypeSchema, exposureSchema, filterSchema,
  idSchema, impactClassSchema, originalMoneySchema, sourceRefSchema, sourceSchema,
  statusSchema, tierSchema, utcSchema,
} from "./base";

const evidenceRefSchema = z.strictObject({
  rawId: idSchema,
  source: sourceSchema,
  sourceRef: sourceRefSchema.nullable(),
});
const evidenceRecordSchema = evidenceRefSchema.extend({
  occurredAt: utcSchema.nullable(),
  receivedAt: utcSchema,
  status: z.string().nullable(),
  rawText: z.string(),
});
export const fixGroupSchema = z.enum([
  "CONTRACT_BILLING", "UNSUPPORTED_SHIPMENT_BILLING", "ENTERPRISE_SLA", "STANDARD_SLA",
  "TRACKING_INCIDENT", "ORPHAN_BILLING", "DATA_REPAIR",
]);
export const exceptionSummarySchema = z.strictObject({
  id: idSchema,
  type: exceptionTypeSchema,
  subtype: z.string(),
  orderRef: sourceRefSchema,
  orderId: idSchema.nullable(),
  carrier: carrierSchema,
  tier: tierSchema,
  impactCents: exposureSchema,
  status: statusSchema,
  active: z.boolean(),
  impactClasses: z.array(impactClassSchema),
  evidenceRefs: z.array(evidenceRefSchema),
  detectedAt: utcSchema,
});
export const impactSchema = z.strictObject({
  key: z.string(),
  impactClass: impactClassSchema,
  cents: exposureSchema,
  policyVersion: z.string(),
  formulaKey: z.string(),
  fixGroup: fixGroupSchema,
  explanation: z.string(),
  evidenceRefs: z.array(evidenceRefSchema),
});
const erpRecordSchema = evidenceRecordSchema.extend({
  customerRef: sourceRefSchema,
  promisedStart: utcSchema.nullable(),
  promisedEnd: utcSchema,
  carrier: carrierSchema,
  tier: tierSchema,
  orderValue: originalMoneySchema,
  contractedRate: originalMoneySchema.nullable(),
});
const trackingRecordSchema = evidenceRecordSchema.extend({
  occurredAt: utcSchema,
  carrier: carrierSchema,
  status: z.enum(["PickedUp", "InTransit", "Delayed", "OutForDelivery", "Delivered"]),
});
const billedRecordSchema = evidenceRecordSchema.extend({
  occurredAt: utcSchema,
  carrier: carrierSchema,
  chargeRef: sourceRefSchema,
  kind: z.enum(["CHARGE", "POSTED_CREDIT", "REFUND_CLAIM"]),
  original: originalMoneySchema,
  usdCents: centsSchema.nullable(),
});
export const exceptionDetailSchema = z.strictObject({
  exception: exceptionSummarySchema,
  erp: erpRecordSchema.nullable(),
  tracking: z.array(trackingRecordSchema),
  billing: z.array(billedRecordSchema),
  contractedCents: exposureSchema.nullable(),
  invoicedCents: centsSchema.nullable(),
  impacts: z.array(impactSchema),
  attributedImpactOwnerId: idSchema.nullable(),
  explanation: z.string(),
  nextAction: z.string(),
});
const breakdownSchema = <Key extends z.ZodType>(key: Key) =>
  z.array(z.strictObject({ key, cents: exposureSchema }));

export const overviewSchema = z.strictObject({
  asOf: utcSchema,
  windowStart: utcSchema,
  policyVersion: z.string(),
  currency: z.literal("USD"),
  filters: filterSchema,
  totalAtRiskCents: exposureSchema,
  overchargeCents: exposureSchema,
  quarantineOpen: countSchema,
  overchargeCount: countSchema.optional(),
  sla: z.strictObject({
    breached: countSchema,
    eligible: countSchema,
    ratePercent: z.string().regex(/^(?:0|[1-9]\d?|100)\.\d{2}$/).nullable(),
  }),
  daily: z.array(z.strictObject({ day: z.iso.date(), linkedCents: exposureSchema, met: countSchema, breached: countSchema, ratePercent: z.string().nullable() })).optional(),
  byType: breakdownSchema(exceptionTypeSchema),
  byCarrier: breakdownSchema(carrierSchema),
  byClass: breakdownSchema(impactClassSchema),
  byTier: breakdownSchema(tierSchema).optional(),
  byFixGroup: breakdownSchema(fixGroupSchema).optional(),
  slaByTier: z.array(z.strictObject({ tier: tierSchema, eligible: countSchema, breached: countSchema, ratePercent: z.string().nullable() })).optional(),
  topFixes: z.array(z.strictObject({
    key: fixGroupSchema,
    cents: exposureSchema,
    contributorCount: countSchema,
    exceptionIds: z.array(idSchema),
  })).max(3),
  topExceptions: z.array(exceptionSummarySchema).max(3),
});
export const communicationsSchema = z.strictObject({
  exceptionId: idSchema,
  diagnosis: z.strictObject({
    exceptionId: idSchema, orderId: idSchema.nullable(), orderRef: sourceRefSchema, type: exceptionTypeSchema, subtype: z.string(), carrier: carrierSchema, tier: tierSchema,
    impactCents: exposureSchema, impactClasses: z.array(impactClassSchema), orderExposureCents: exposureSchema,
    asOf: utcSchema, promisedAt: utcSchema.nullable(), deliveredAt: utcSchema.nullable(), latestTrackingAt: utcSchema.nullable(),
    contractedCents: exposureSchema.nullable(), invoicedCents: centsSchema.nullable(), policyVersion: z.string(),
    impacts: z.array(impactSchema), attributedImpactOwnerId: idSchema.nullable(),
    observation: z.string(), concern: z.string(), unknownCause: z.string(), calculation: z.string(), comparison: z.string(),
    nextAction: z.string(), team: z.string(), missingEvidence: z.array(z.string()), evidenceRefs: z.array(evidenceRefSchema),
    relatedExceptions: z.array(z.strictObject({ id: idSchema, type: z.string(), impactCents: exposureSchema })),
    sourceEvidence: z.strictObject({
      erp: z.strictObject({ rawId: idSchema, sourceRef: sourceRefSchema.nullable(), orderValue: originalMoneySchema, contractedRate: originalMoneySchema.nullable() }).nullable(),
      tracking: z.array(z.strictObject({ rawId: idSchema, sourceRef: sourceRefSchema.nullable(), occurredAt: utcSchema, status: z.string() })),
      billing: z.array(z.strictObject({ rawId: idSchema, sourceRef: sourceRefSchema.nullable(), occurredAt: utcSchema,
        kind: z.enum(["CHARGE","POSTED_CREDIT","REFUND_CLAIM"]), original: originalMoneySchema, usdCents: centsSchema.nullable() })),
    }),
  }),
  grounding: z.strictObject({ status: z.literal("VERIFIED"), evidenceCount: countSchema }),
  templates: z.array(z.strictObject({
    kind: z.enum(["CARRIER_DISPUTE", "CUSTOMER_UPDATE"]),
    recipient: z.string(),
    subject: z.string(),
    body: z.string(),
    evidenceRefs: z.array(evidenceRefSchema),
  })).max(2),
});

export type Overview = z.infer<typeof overviewSchema>;
export type ExceptionSummary = z.infer<typeof exceptionSummarySchema>;
export type ExceptionDetail = z.infer<typeof exceptionDetailSchema>;
export type Communications = z.infer<typeof communicationsSchema>;
