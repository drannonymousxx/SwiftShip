import { randomUUID } from "node:crypto";
import type { Pool, PoolClient } from "pg";
import { issueSchema, repairContextSchema, replaySchema, validationSchema, type ReplayBody } from "@/lib/contracts/operations";
import type { Source } from "@/lib/contracts/base";
import { digest, inSession, isoSql, type Session } from "@/lib/db/scoped";
import { verifiedBaseline } from "./fixtures";
import { priorMutation, recordMutation, reserveMutation } from "./mutations";
import { allowedFields, identityField, normalize, readableIdentity } from "./normalize";
import { parseFeed, type Feed } from "./parse";
import { ServiceProblem } from "./problem";
import { batchNow, writeBatch } from "./service";
import { inspectFeeds } from "./write";

type Target = {
  rawId: string; batchId: string; raw: string; ordinal: number; source: Source; sourceRef: string | null;
  status: "OPEN" | "CORRECTED"; scope: "RECORD" | "FILE"; parsed: Record<string, unknown> | null;
  operation: string | null; key: string | null; code: string; field: string | null;
};

async function targetFor(client: PoolClient, session: string, id: string) {
  const { rows: [target] } = await client.query<Target>(`
    SELECT q.raw_id AS "rawId", r.batch_id AS "batchId", r.raw_text AS raw, r.ordinal, r.scope,
      r.source_ref AS "sourceRef", r.parsed_payload AS parsed, r.source, q.status, q.error_code AS code,
      q.field_path AS field, b.request_operation AS operation, b.request_key AS key
    FROM swiftship.quarantine q
    JOIN swiftship.raw_records r ON (q.session_id,q.raw_id)=(r.session_id,r.id)
    JOIN swiftship.ingestion_batches b ON (r.session_id,r.batch_id)=(b.session_id,b.id)
    WHERE q.session_id=$1 AND q.id=$2
  `, [session, id]);
  if (!target) throw new ServiceProblem(404, "NOT_FOUND", "The requested record was not found.");
  return target;
}

let baseline: ReturnType<typeof inspectFeeds> | undefined;
async function originalFields(target: Target, asOf: string) {
  if (target.key === "swiftship-bootstrap-v1") {
    baseline ??= inspectFeeds(await verifiedBaseline(), asOf);
    const stored = baseline[target.ordinal - 1];
    if (stored && stored.source === target.source && stored.occurrence.raw === target.raw) {
      return { fields: stored.occurrence.fields, numeric: stored.occurrence.numeric, trusted: true };
    }
  }
  if (target.scope === "RECORD" && target.raw.trimStart().startsWith("{")) {
    const row = parseFeed({ source: target.source, format: "json", content: "[" + target.raw + "]" }).rows[0];
    if (row && !row.issue) return { fields: row.fields, numeric: row.numeric, trusted: target.operation === "simulate" };
  }
  return { fields: target.parsed ?? {}, numeric: new Set<string>(), trusted: target.operation === "simulate" };
}

function correctionFields(target: Target) {
  const names = Array.from(allowedFields[target.source]).filter(field =>
    field !== "available_at" && (field !== identityField[target.source] || !target.sourceRef));
  if (target.code === "UNSUPPORTED_FIELD" && target.field && target.field !== "$") names.push(target.field);
  return names;
}

export function repairContext(pool: Pool, token: string | undefined, id: string) {
  return inSession(pool, token, false, async (client, session) => {
    const target = await targetFor(client, session.id, id);
    const original = await originalFields(target, session.asOf);
    const editable = correctionFields(target);
    const fields = Object.fromEntries(Object.entries(original.fields).filter(
      ([name, value]) => editable.includes(name) && typeof value === "string"));
    const { rows } = await client.query(`
      SELECT id AS "attemptId",status,corrected_raw_id AS "correctedRawId",
        CASE WHEN error_code IS NULL THEN NULL ELSE
          jsonb_build_object('code',error_code,'fieldPath',field_path,'reason',reason) END AS issue,
        ${isoSql("created_at")} AS "occurredAt"
      FROM swiftship.replay_attempts WHERE session_id=$1 AND quarantine_id=$2 ORDER BY created_at DESC,id LIMIT 100
    `, [session.id, id]);
    return repairContextSchema.parse({ editable: target.status === "OPEN", fields, allowedFields: editable, attempts: rows });
  });
}

async function correctedFeed(target: Target, session: Session, correction: ReplayBody["correction"]): Promise<Feed> {
  if (target.status !== "OPEN") throw new ServiceProblem(409, "CONFLICT", "This quarantine item has already been corrected.");
  const original = await originalFields(target, session.asOf);
  const allowed = correctionFields(target);
  const fields = Object.assign(Object.create(null) as Record<string, unknown>, original.fields);
  if (!original.trusted) delete fields.available_at;
  else fields.available_at ??= session.asOf;
  if (target.sourceRef) fields[identityField[target.source]] = target.sourceRef;
  for (const [name, value] of Object.entries(correction)) {
    if (!allowed.includes(name) || (!allowedFields[target.source].has(name) && value !== null)) {
      throw new ServiceProblem(400, "INVALID_INPUT", "The correction contains a locked or unsupported field.");
    }
    if (value === null) delete fields[name];
    else fields[name] = value;
  }
  const properties = Object.entries(fields).map(([name, value]) => {
    // The strict JSON parser preserves numeric tokens as lexical strings. Keep
    // untouched numeric fields numeric, including invalid numeric source IDs.
    const serialized = original.numeric.has(name) && !Object.hasOwn(correction, name) ? value : JSON.stringify(value);
    return JSON.stringify(name) + ":" + serialized;
  });
  const feed = { source: target.source, format: "json", content: "[{" + properties.join(",") + "}]", trustedFixture: original.trusted } as const;
  if (Buffer.byteLength(feed.content) > 16_384) {
    throw new ServiceProblem(413, "PAYLOAD_TOO_LARGE", "The corrected record exceeds 16 KiB.");
  }
  return feed;
}

export function validateCorrection(pool: Pool, token: string | undefined, id: string, correction: ReplayBody["correction"]) {
  return inSession(pool, token, false, async (client, session) => {
    const feed = await correctedFeed(await targetFor(client, session.id, id), session, correction);
    const normalized = normalize(feed.source, parseFeed(feed).rows[0]!, feed.trustedFixture, session.asOf);
    return validationSchema.parse("row" in normalized ? { valid: true } : { valid: false, issue: normalized });
  });
}

async function savedReplay(client: PoolClient, session: string, attemptId: string) {
  const { rows: [row] } = await client.query(`
    SELECT a.status,a.id AS "attemptId",r.batch_id AS "batchId", a.corrected_raw_id AS "correctedRawId",
      jsonb_build_object('code',a.error_code,'fieldPath',a.field_path,'reason',a.reason) AS issue
    FROM swiftship.replay_attempts a JOIN swiftship.raw_records r ON (a.session_id,a.corrected_raw_id)=(r.session_id,r.id)
    WHERE a.session_id=$1 AND a.id=$2
  `, [session, attemptId]);
  return row.status === "ACCEPTED"
    ? replaySchema.parse({ status: row.status, attemptId, correctedRawId: row.correctedRawId,
      batch: await batchNow(client, session, row.batchId) })
    : replaySchema.parse({ status: row.status, attemptId, correctedRawId: row.correctedRawId, issue: issueSchema.parse(row.issue) });
}

export function replayCorrection(pool: Pool, token: string | undefined, id: string, key: string, correction: ReplayBody["correction"]) {
  return inSession(pool, token, true, async (client, session) => {
    const target = await targetFor(client, session.id, id);
    const fingerprint = digest(JSON.stringify([id, Object.entries(correction).sort(([a], [b]) => a.localeCompare(b))]));
    const prior = await priorMutation(client, session.id, "replay", key, fingerprint);
    if (prior) return { result: await savedReplay(client, session.id, prior.result_id), replayed: true };

    const feed = await correctedFeed(target, session, correction);
    if (target.sourceRef && readableIdentity(target.source, parseFeed(feed).rows[0]!) !== target.sourceRef) {
      throw new ServiceProblem(400, "INVALID_INPUT", "The original source identity is locked.");
    }
    await reserveMutation(client, session.id);
    const { occurrences: [row] } = await writeBatch(client, session, [feed], {
      operation: "replay", key, fingerprint, original: { batchId: target.batchId, rawId: target.rawId },
    });
    if (!row) throw new Error("Replay did not produce an evidence row");
    const attemptId = randomUUID();
    const accepted = row.error_code === null;
    await recordMutation(client, session.id, "replay", key, fingerprint, attemptId, accepted ? "COMMITTED" : "REJECTED");
    await client.query(`
      INSERT INTO swiftship.replay_attempts
        (session_id,id,quarantine_id,original_raw_id,corrected_raw_id,request_key,status,error_code,field_path,reason)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
    `, [session.id, attemptId, id, target.rawId, row.raw_id, key, accepted ? "ACCEPTED" : "REJECTED",
      row.error_code, row.field_path, row.reason]);
    if (accepted) await client.query(`
      UPDATE swiftship.quarantine SET status='CORRECTED',resolution_attempt_id=$3 WHERE session_id=$1 AND id=$2
    `, [session.id, id, attemptId]);
    return { result: await savedReplay(client, session.id, attemptId), replayed: false };
  });
}
