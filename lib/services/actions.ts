import { randomUUID } from "node:crypto";
import type { Pool, PoolClient } from "pg";
import { auditSchema, type ActionBody } from "@/lib/contracts/operations";
import { digest, inSession, isoSql } from "@/lib/db/scoped";
import { advanceSnapshot, priorMutation, recordMutation, reserveMutation } from "@/lib/ingestion/mutations";
import { ServiceProblem } from "@/lib/ingestion/problem";

const auditColumns = `id,exception_id AS "exceptionId",action,previous_status AS "previousStatus",status,reason,
  ${isoSql("occurred_at")} AS "occurredAt"`;

async function auditEntry(client: PoolClient, session: string, id: string) {
  const { rows: [row] } = await client.query(`
    SELECT ${auditColumns} FROM swiftship.action_audit WHERE session_id=$1 AND id=$2
  `, [session, id]);
  return auditSchema.parse(row);
}

export function applyAction(pool: Pool, token: string | undefined, id: string, key: string, body: ActionBody) {
  return inSession(pool, token, true, async (client, session) => {
    const fingerprint = digest(JSON.stringify([id, body.action, body.expectedStatus, body.reason]));
    const prior = await priorMutation(client, session.id, "action", key, fingerprint);
    if (prior) return { result: await auditEntry(client, session.id, prior.result_id), replayed: true };
    await reserveMutation(client, session.id);
    const auditId = randomUUID();
    await recordMutation(client, session.id, "action", key, fingerprint, auditId);
    try {
      await client.query("SELECT swiftship.apply_exception_action($1,$2,$3,$4,$5,$6)",
        [id, body.action, body.expectedStatus, body.reason, key, auditId]);
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code === "P0002") throw new ServiceProblem(404, "NOT_FOUND", "The requested exception was not found.");
      if (code === "P0001") throw new ServiceProblem(409, "CONFLICT", "This action is no longer available. Review the current exception state.");
      throw error;
    }
    await advanceSnapshot(client, session.id);
    return { result: await auditEntry(client, session.id, auditId), replayed: false };
  });
}

export function actionHistory(pool: Pool, token: string | undefined, id: string) {
  return inSession(pool, token, false, async (client, session) => {
    const exists = await client.query("SELECT 1 FROM swiftship.exceptions WHERE session_id=$1 AND id=$2", [session.id, id]);
    if (!exists.rowCount) throw new ServiceProblem(404, "NOT_FOUND", "The requested exception was not found.");
    const { rows } = await client.query(`
      SELECT ${auditColumns} FROM swiftship.action_audit WHERE session_id=$1 AND exception_id=$2
      ORDER BY occurred_at DESC,id DESC LIMIT 100
    `, [session.id, id]);
    return auditSchema.array().parse(rows);
  });
}
