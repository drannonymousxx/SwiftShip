import { createHash, randomBytes } from "node:crypto";
import type { Pool, PoolClient } from "pg";

import { ServiceProblem } from "@/lib/ingestion/problem";

export type Session = Readonly<{
  id: string;
  asOf: string;
  expiresAt: string;
  seedVersion: string;
  revision: string;
  bootstrapState: string;
}>;

export const digest = (value: string | Buffer) => createHash("sha256").update(value).digest();

export function newToken() {
  return randomBytes(32).toString("base64url");
}

function tokenDigest(token: string | undefined) {
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const bytes = Buffer.from(token, "base64url");
  return bytes.length === 32 && bytes.toString("base64url") === token ? digest(bytes) : null;
}

export function sessionRequired(): never {
  throw new ServiceProblem(401, "SESSION_REQUIRED", "Start or renew your demo session.");
}

export async function transaction<T>(pool: Pool, readOnly: boolean, work: (client: PoolClient) => Promise<T>) {
  const client = await pool.connect();
  let discard = false;
  try {
    await client.query(readOnly ? "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY" : "BEGIN");
    const { rows: [login] } = await client.query<{
      rolsuper: boolean; rolbypassrls: boolean; rolcreaterole: boolean; rolcreatedb: boolean;
      can_create: boolean; owns_schema: boolean;
    }>(`
      SELECT r.rolsuper, r.rolbypassrls, r.rolcreaterole, r.rolcreatedb,
        has_schema_privilege(session_user, 'swiftship', 'CREATE') AS can_create,
        pg_has_role(session_user, n.nspowner, 'MEMBER') AS owns_schema
      FROM pg_roles r CROSS JOIN pg_namespace n WHERE r.rolname = session_user AND n.nspname = 'swiftship'
    `);
    if (!login || Object.values(login).some(Boolean)) {
      throw new ServiceProblem(503, "UNAVAILABLE", "The database runtime account is unavailable.");
    }
    await client.query("SET LOCAL ROLE swiftship_runtime");
    await client.query("SET LOCAL statement_timeout = '20s'");
    await client.query("SET LOCAL lock_timeout = '8s'");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch { discard = true; }
    throw error;
  } finally {
    client.release(discard);
  }
}

export async function resolveSession(client: PoolClient, token: string | undefined) {
  const hash = tokenDigest(token);
  if (!hash) return null;
  const { rows: [row] } = await client.query<{ id: string | null }>(
    "SELECT swiftship.resolve_demo_session($1) AS id", [hash],
  );
  return row?.id ?? null;
}

export async function createSession(client: PoolClient, token: string, clientKey: string) {
  const { rows: [row] } = await client.query<{ id: string | null }>(
    "SELECT swiftship.create_demo_session($1, $2) AS id",
    [tokenDigest(token), digest(clientKey)],
  );
  if (!row?.id) throw new ServiceProblem(429, "RATE_LIMITED", "Demo session creation is temporarily limited.", 3600);
  return row.id;
}

export function isoSql(column: string) {
  return `to_char(${column} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;
}

export async function bindSession(client: PoolClient, id: string, lock: boolean) {
  await client.query("SELECT set_config('swiftship.session_id', $1, true)", [id]);
  const { rows: [row] } = await client.query<Session>(`
    SELECT id, ${isoSql("as_of")} AS "asOf", ${isoSql("expires_at")} AS "expiresAt",
      seed_version AS "seedVersion", snapshot_revision::text AS revision, bootstrap_state AS "bootstrapState"
    FROM swiftship.demo_sessions WHERE id = $1 AND expires_at > clock_timestamp() ${lock ? "FOR UPDATE" : ""}
  `, [id]);
  return row ?? sessionRequired();
}

export async function inSession<T>(pool: Pool, token: string | undefined, write: boolean,
  work: (client: PoolClient, session: Session) => Promise<T>) {
  if (!tokenDigest(token)) sessionRequired();
  return transaction(pool, !write, async (client) => {
    const id = await resolveSession(client, token);
    if (!id) sessionRequired();
    return work(client, await bindSession(client, id, write));
  });
}
