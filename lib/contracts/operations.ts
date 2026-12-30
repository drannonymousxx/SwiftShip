import { z } from "zod";
import {
  centsSchema, countSchema, exceptionTypeSchema, exposureSchema, idSchema, sourceSchema, sourceRefSchema, statusSchema, utcSchema,
} from "./base";

export const jsonValueSchema = z.json();
export const ingestBodySchema = z.discriminatedUnion("mode", [
  z.strictObject({ mode: z.literal("baseline") }),
  z.strictObject({
    mode: z.literal("upload"),
    source: sourceSchema,
    format: z.enum(["csv", "json"]),
    content: z.string().min(1).max(1_048_576),
  }),
]);
export const issueSchema = z.strictObject({
  code: z.string(),
  fieldPath: z.string().nullable(),
  reason: z.string(),
});
export const batchSchema = z.strictObject({
  batchId: idSchema,
  source: sourceSchema.or(z.enum(["baseline", "simulation"])),
  received: countSchema,
  inserted: countSchema,
  exactDuplicates: countSchema,
  conflictingDuplicates: countSchema,
  quarantined: countSchema,
  aliasMappings: z.array(z.strictObject({ from: z.string(), to: z.string(), count: countSchema })),
  sourceCounts: z.array(z.strictObject({ source: sourceSchema, received: countSchema, inserted: countSchema, exactDuplicates: countSchema, conflictingDuplicates: countSchema, quarantined: countSchema })).optional(),
  replayOf: idSchema.nullable(),
  completedAt: utcSchema,
  startedAt: utcSchema.optional(),
  status: z.literal("COMPLETE").optional(),
});
export const quarantineSummarySchema = z.strictObject({
  id: idSchema,
  rawId: idSchema,
  batchId: idSchema,
  source: sourceSchema,
  recordRef: sourceRefSchema.nullable(),
  issue: issueSchema,
  status: z.enum(["OPEN", "CORRECTED"]),
  createdAt: utcSchema,
  rawPreview: z.string().max(4096),
  rawTruncated: z.boolean(),
});
export const quarantineSchema = quarantineSummarySchema.extend({ raw: z.string() });
export const replayBodySchema = z.strictObject({
  correction: z.record(z.string().regex(/^[A-Za-z_][A-Za-z0-9_]{0,63}$/),
    z.string().max(512).nullable()).refine(fields => Object.keys(fields).length > 0 && Object.keys(fields).length <= 20),
  validateOnly: z.boolean().optional(),
});
export const replaySchema = z.discriminatedUnion("status", [
  z.strictObject({
    status: z.literal("ACCEPTED"),
    attemptId: idSchema,
    correctedRawId: idSchema,
    batch: batchSchema,
  }),
  z.strictObject({
    status: z.literal("REJECTED"),
    attemptId: idSchema,
    correctedRawId: idSchema,
    issue: issueSchema,
  }),
]);
export const validationSchema = z.discriminatedUnion("valid", [
  z.strictObject({ valid: z.literal(true) }),
  z.strictObject({ valid: z.literal(false), issue: issueSchema }),
]);
export const repairContextSchema = z.strictObject({
  editable: z.boolean(),
  fields: z.record(z.string(), z.string()),
  allowedFields: z.array(z.string()),
  attempts: z.array(z.strictObject({
    attemptId: idSchema,
    correctedRawId: idSchema,
    status: z.enum(["ACCEPTED", "REJECTED"]),
    issue: issueSchema.nullable(),
    occurredAt: utcSchema,
  })),
});
export const simulationSchema = z.strictObject({
  batch: batchSchema,
  createdExceptions: z.array(z.strictObject({
    id: idSchema, orderRef: sourceRefSchema, type: exceptionTypeSchema, cents: exposureSchema,
  })),
  beforeCents: exposureSchema,
  afterCents: exposureSchema,
  deltaCents: centsSchema,
});
export const simulateBodySchema = z.strictObject({ scenario: z.literal("dirty-feed-v1") });
export const actionBodySchema = z.strictObject({
  action: z.enum(["APPROVE_DISPUTE", "MARK_RESOLVED", "ESCALATE"]),
  reason: z.string().trim().min(1).max(500).refine(value => value.isWellFormed() && !value.includes("\0")),
});
export const actionRequestSchema = actionBodySchema.extend({ expectedStatus: statusSchema });
export const auditSchema = z.strictObject({
  id: idSchema,
  exceptionId: idSchema,
  action: actionBodySchema.shape.action,
  previousStatus: statusSchema,
  status: statusSchema,
  reason: z.string(),
  occurredAt: utcSchema,
});
export const demoSessionSchema = z.strictObject({
  asOf: utcSchema,
  expiresAt: utcSchema,
  seedVersion: z.string(),
});

export type BatchResult = z.infer<typeof batchSchema>;
export type QuarantineRecord = z.infer<typeof quarantineSchema>;
export type AuditEvent = z.infer<typeof auditSchema>;

export const rawOccurrenceSchema = z.strictObject({
  rawId: idSchema,
  batchId: idSchema,
  source: sourceSchema,
  recordRef: sourceRefSchema.nullable(),
  ordinal: countSchema,
  scope: z.enum(["RECORD", "FILE"]),
  outcome: z.enum(["INSERTED", "EXACT_DUPLICATE", "CONFLICTING_DUPLICATE", "QUARANTINED"]),
  receivedAt: utcSchema,
  payloadSha256: z.string().regex(/^[a-f0-9]{64}$/),
  raw: z.string(),
});

export type ActionBody = z.infer<typeof actionRequestSchema>;
export type ReplayBody = z.infer<typeof replayBodySchema>;
