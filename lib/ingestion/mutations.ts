import type { PoolClient } from "pg";
import { ServiceProblem } from "./problem";

export type Operation = "ingest" | "replay" | "simulate" | "action";

export async function priorMutation(client: PoolClient, session: string, operation: Operation, key: string, fingerprint: Buffer) {
  const { rows: [prior] } = await client.query<{ fingerprint: Buffer; result_id: string; result: unknown }>(
    "SELECT fingerprint,result_id,result FROM swiftship.mutation_requests WHERE session_id=$1 AND operation=$2 AND request_key=$3",
    [session, operation, key],
  );
  if (prior && !prior.fingerprint.equals(fingerprint)) {
    throw new ServiceProblem(409, "CONFLICT", "The idempotency key was already used for a different request.");
  }
  return prior;
}

export async function recordMutation(client: PoolClient, session: string, operation: Operation, key: string,
  fingerprint: Buffer, id: string, status: "COMMITTED" | "REJECTED" = "COMMITTED", result: unknown = null) {
  await client.query(`
    INSERT INTO swiftship.mutation_requests(session_id,operation,request_key,fingerprint,result_id,status,result)
    VALUES ($1,$2,$3,$4,$5,$6,$7)
  `, [session, operation, key, fingerprint, id, status, result]);
}

export async function reserveMutation(client: PoolClient, session: string) {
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

export async function advanceSnapshot(client: PoolClient, session: string) {
  await client.query("UPDATE swiftship.demo_sessions SET snapshot_revision=snapshot_revision+1 WHERE id=$1", [session]);
}
