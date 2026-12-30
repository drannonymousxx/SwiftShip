import { createHmac, timingSafeEqual } from "node:crypto";
import type { Pool, PoolClient } from "pg";
import { z } from "zod";

import { idSchema, listQuerySchema, pageSchema, utcSchema } from "@/lib/contracts/base";
import { batchSchema, quarantineSchema, quarantineSummarySchema, rawOccurrenceSchema } from "@/lib/contracts/operations";
import { inSession, isoSql } from "@/lib/db/scoped";
import { ServiceProblem } from "./problem";
import { batchColumns } from "./service";

export const ingestionPageSchema = listQuerySchema.pick({ limit: true, cursor: true });
export type PageQuery = z.infer<typeof ingestionPageSchema>;

const cursorSchema = z.strictObject({
  route: z.enum(["batches", "quarantine"]),
  revision: z.string().regex(/^\d+$/),
  time: utcSchema,
  id: idSchema,
});
type Cursor = z.infer<typeof cursorSchema>;

function sign(payload: string, token: string) {
  return createHmac("sha256", token).update("swiftship/ingestion-cursor/v1\0").update(payload).digest("base64url");
}

function encodeCursor(value: Cursor, token: string) {
  const payload = Buffer.from(JSON.stringify(value)).toString("base64url");
  return payload + sign(payload, token);
}

function readCursor(raw: string | undefined, route: Cursor["route"], revision: string, token: string) {
  if (!raw) return null;
  let parsed: Cursor;
  try {
    if (raw.length <= 43 || !/^[A-Za-z0-9_-]{1,512}$/.test(raw)) throw new Error("Bad cursor encoding");
    const payload = raw.slice(0, -43);
    const signature = raw.slice(-43);
    if (!timingSafeEqual(Buffer.from(signature), Buffer.from(sign(payload, token)))) throw new Error("Bad cursor signature");
    parsed = cursorSchema.parse(JSON.parse(Buffer.from(payload, "base64url").toString("utf8")));
    if (parsed.route !== route) throw new Error("Bad cursor endpoint");
  } catch {
    throw new ServiceProblem(400, "INVALID_INPUT", "The pagination cursor is invalid.");
  }
  if (parsed.revision !== revision) throw new ServiceProblem(409, "CONFLICT", "The data changed. Restart at the first page.");
  return parsed;
}

function paginate<Row extends Record<string, unknown>>(rows: Row[], query: PageQuery, route: Cursor["route"],
  revision: string, token: string, position: (row: Row) => { time: string; id: string }) {
  const items = rows.slice(0, query.limit);
  const last = items.at(-1);
  return {
    items,
    nextCursor: rows.length > query.limit && last
      ? encodeCursor({ route, revision, ...position(last) }, token) : null,
  };
}

export function listBatches(pool: Pool, token: string | undefined, query: PageQuery) {
  return inSession(pool, token, false, async (client, session) => {
    const cursor = readCursor(query.cursor, "batches", session.revision, token!);
    const { rows } = await client.query(`
      SELECT ${batchColumns}, (SELECT coalesce(jsonb_agg(to_jsonb(s) ORDER BY s.source),'[]'::jsonb) FROM (
        SELECT source,count(*)::int AS received,count(*) FILTER(WHERE outcome='INSERTED')::int AS inserted,
          count(*) FILTER(WHERE outcome='EXACT_DUPLICATE')::int AS "exactDuplicates",
          count(*) FILTER(WHERE outcome='CONFLICTING_DUPLICATE')::int AS "conflictingDuplicates",
          count(*) FILTER(WHERE outcome IN ('CONFLICTING_DUPLICATE','QUARANTINED'))::int AS quarantined
        FROM swiftship.raw_records r WHERE r.session_id=$1 AND r.batch_id=b.id GROUP BY source
      ) s) AS "sourceCounts" FROM swiftship.ingestion_batches b
      WHERE session_id=$1 AND status='COMPLETE' AND (
        $2::timestamptz IS NULL OR completed_at < $2 OR (completed_at=$2 AND id>$3::uuid)
      )
      ORDER BY completed_at DESC,id ASC LIMIT $4
    `, [session.id, cursor?.time ?? null, cursor?.id ?? null, query.limit + 1]);
    return pageSchema(batchSchema).parse(paginate(rows, query, "batches", session.revision, token!,
      (last) => ({ time: last.completedAt, id: last.batchId })));
  });
}

const quarantineColumns = `
  q.id,q.raw_id AS "rawId",r.batch_id AS "batchId",q.source,r.source_ref AS "recordRef",
  jsonb_build_object('code',q.error_code,'fieldPath',q.field_path,'reason',q.reason) AS issue,
  q.status,${isoSql("q.created_at")} AS "createdAt",left(r.raw_text,4096) AS "rawPreview",
  char_length(r.raw_text)>4096 AS "rawTruncated"
`;
const quarantineSource = "FROM swiftship.quarantine q JOIN swiftship.raw_records r ON (r.session_id,r.id)=(q.session_id,q.raw_id)";

function boundedPreview<T extends { rawPreview: string; rawTruncated: boolean }>(row: T): T {
  return row.rawPreview.length <= 4096 ? row : {
    ...row, rawPreview: row.rawPreview.slice(0, 4096).toWellFormed(), rawTruncated: true,
  };
}

export function listQuarantine(pool: Pool, token: string | undefined, query: PageQuery) {
  return inSession(pool, token, false, async (client, session) => {
    const cursor = readCursor(query.cursor, "quarantine", session.revision, token!);
    const { rows } = await client.query(`
      SELECT ${quarantineColumns} ${quarantineSource}
      WHERE q.session_id=$1 AND (
        $2::timestamptz IS NULL OR q.created_at < $2 OR (q.created_at=$2 AND q.id>$3::uuid)
      )
      ORDER BY q.created_at DESC,q.id ASC LIMIT $4
    `, [session.id, cursor?.time ?? null, cursor?.id ?? null, query.limit + 1]);
    return pageSchema(quarantineSummarySchema).parse(paginate(rows.map(boundedPreview), query,
      "quarantine", session.revision, token!, (last) => ({ time: last.createdAt, id: last.id })));
  });
}

async function one(client: PoolClient, sql: string, session: string, id: string) {
  const { rows: [row] } = await client.query(sql, [session, id]);
  if (!row) throw new ServiceProblem(404, "NOT_FOUND", "The requested record was not found.");
  return row;
}

export function quarantineDetail(pool: Pool, token: string | undefined, id: string) {
  return inSession(pool, token, false, async (client, session) => {
    return quarantineSchema.parse(boundedPreview(await one(client, `
      SELECT ${quarantineColumns},r.raw_text AS raw ${quarantineSource}
      WHERE q.session_id=$1 AND q.id=$2
    `, session.id, id)));
  });
}

export function rawDetail(pool: Pool, token: string | undefined, id: string) {
  return inSession(pool, token, false, async (client, session) => {
    return rawOccurrenceSchema.parse(await one(client, `
      SELECT id AS "rawId",batch_id AS "batchId",source,source_ref AS "recordRef",ordinal,scope,outcome,
        ${isoSql("received_at")} AS "receivedAt",encode(payload_digest,'hex') AS "payloadSha256",raw_text AS raw
      FROM swiftship.raw_records WHERE session_id=$1 AND id=$2
    `, session.id, id));
  });
}
