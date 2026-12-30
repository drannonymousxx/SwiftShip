import { randomUUID } from "node:crypto";
import type { Pool, PoolClient } from "pg";

import { batchSchema, type BatchResult } from "@/lib/contracts/operations";
import { bindSession, createSession, digest, inSession, isoSql, newToken, resolveSession, transaction,
  type Session } from "@/lib/db/scoped";
import { verifiedBaseline } from "./fixtures";
import type { Feed } from "./parse";
import { ServiceProblem } from "./problem";
import { inspectFeeds, writeOccurrences } from "./write";

export const batchColumns = `
  id AS "batchId", source, received, inserted, exact_duplicates AS "exactDuplicates",
  conflicting_duplicates AS "conflictingDuplicates", quarantined, alias_mappings AS "aliasMappings",
  replay_of AS "replayOf", ${isoSql("started_at")} AS "startedAt",
  ${isoSql("completed_at")} AS "completedAt", status
`;

export type IngestResult = Readonly<{ batch: BatchResult; replayed: boolean }>;

function feedFingerprint(feeds: readonly Feed[]) {
  return digest(JSON.stringify(feeds.map((feed) => [
    feed.source, feed.format, feed.trustedFixture === true, digest(Buffer.from(feed.content, "utf16le")).toString("hex"),
  ])));
}

async function batchNow(client: PoolClient, session: string, id: string) {
  const result = await client.query(
    `SELECT ${batchColumns} FROM swiftship.ingestion_batches WHERE session_id=$1 AND id=$2 AND status='COMPLETE'`,
    [session, id],
  );
  return batchSchema.parse(result.rows[0]);
}

async function reserveMutation(client: PoolClient, session: string) {
  const result = await client.query(`
    UPDATE swiftship.demo_sessions
    SET mutation_count=mutation_count+1,
        mutation_window_count=CASE WHEN mutation_window_started_at > statement_timestamp()-interval '1 minute'
          THEN mutation_window_count+1 ELSE 1 END,
        mutation_window_started_at=CASE WHEN mutation_window_started_at > statement_timestamp()-interval '1 minute'
          THEN mutation_window_started_at ELSE statement_timestamp() END
    WHERE id=$1 AND mutation_count < 100 AND
      (mutation_window_started_at IS NULL OR mutation_window_started_at <= statement_timestamp()-interval '1 minute'
       OR mutation_window_count < 12)
  `, [session]);
  if (!result.rowCount) throw new ServiceProblem(429, "RATE_LIMITED", "The demo mutation limit was reached.", 60);
}

async function recordRequest(client: PoolClient, session: string, key: string, fingerprint: Buffer, batch: string) {
  await client.query(`
    INSERT INTO swiftship.mutation_requests(session_id,operation,request_key,fingerprint,result_id,status)
    VALUES ($1,'ingest',$2,$3,$4,'COMMITTED')
  `, [session, key, fingerprint, batch]);
}

async function ingestLocked(client: PoolClient, session: Session, key: string, feeds: readonly Feed[]): Promise<IngestResult> {
  if (!feeds.length) throw new Error("Ingestion requires at least one feed");
  const source = feeds.length === 1 ? feeds[0]!.source : "baseline";
  const fingerprint = feedFingerprint(feeds);
  const { rows: [prior] } = await client.query<{ fingerprint: Buffer; result_id: string }>(`
    SELECT fingerprint,result_id FROM swiftship.mutation_requests
    WHERE session_id=$1 AND operation='ingest' AND request_key=$2
  `, [session.id, key]);
  if (prior) {
    if (!prior.fingerprint.equals(fingerprint)) {
      throw new ServiceProblem(409, "CONFLICT", "The idempotency key was already used for a different request.");
    }
    return { batch: await batchNow(client, session.id, prior.result_id), replayed: true };
  }

  await reserveMutation(client, session.id);
  const { rows: [same] } = await client.query<{ id: string }>(`
    SELECT id FROM swiftship.ingestion_batches
    WHERE session_id=$1 AND source=$2 AND fingerprint=$3 AND status='COMPLETE' AND purpose='INGEST'
    ORDER BY completed_at,id LIMIT 1
  `, [session.id, source, fingerprint]);
  if (same) {
    await recordRequest(client, session.id, key, fingerprint, same.id);
    return { batch: await batchNow(client, session.id, same.id), replayed: true };
  }

  const checked = inspectFeeds(feeds, session.asOf);
  const { rows: [current] } = await client.query<{ count: number }>(
    "SELECT count(*)::int AS count FROM swiftship.raw_records WHERE session_id=$1", [session.id],
  );
  if (!current || current.count + checked.length > 20_000) {
    throw new ServiceProblem(429, "RATE_LIMITED", "The demo raw-evidence limit was reached.");
  }
  const id = randomUUID();
  await recordRequest(client, session.id, key, fingerprint, id);
  await client.query(`
    INSERT INTO swiftship.ingestion_batches(session_id,id,source,fingerprint,request_operation,request_key)
    VALUES ($1,$2,$3,$4,'ingest',$5)
  `, [session.id, id, source, fingerprint, key]);
  const result = await writeOccurrences(client, session.id, id, checked);
  await client.query(`
    UPDATE swiftship.ingestion_batches SET status='COMPLETE',completed_at=clock_timestamp(),
      received=$3,inserted=$4,exact_duplicates=$5,conflicting_duplicates=$6,quarantined=$7,alias_mappings=$8
    WHERE session_id=$1 AND id=$2
  `, [session.id, id, result.received, result.inserted, result.exactDuplicates,
    result.conflictingDuplicates, result.quarantined, JSON.stringify(result.aliasMappings)]);
  await client.query("SELECT swiftship.reconcile_current_session()");
  await client.query("UPDATE swiftship.demo_sessions SET snapshot_revision=snapshot_revision+1 WHERE id=$1", [session.id]);
  return { batch: await batchNow(client, session.id, id), replayed: false };
}

export function ingest(pool: Pool, token: string | undefined, key: string, feeds: readonly Feed[]) {
  return inSession(pool, token, true, (client, session) => ingestLocked(client, session, key, feeds));
}

export async function openDemo(pool: Pool, previousToken: string | undefined, clientKey: string) {
  return transaction(pool, false, async (client) => {
    const existing = await resolveSession(client, previousToken);
    if (existing) return { session: await bindSession(client, existing, false), newToken: null };
    const token = newToken();
    const id = await createSession(client, token, clientKey);
    const session = await bindSession(client, id, true);
    await ingestLocked(client, session, "swiftship-bootstrap-v1", await verifiedBaseline());
    await client.query("UPDATE swiftship.demo_sessions SET bootstrap_state='READY' WHERE id=$1", [id]);
    return { session: await bindSession(client, id, false), newToken: token };
  });
}
