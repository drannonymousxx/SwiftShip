import "server-only";

import pg from "pg";
import { readRuntimeEnv } from "@/lib/server/env";
import { ServiceProblem } from "@/lib/ingestion/problem";

let pool: pg.Pool | undefined;

export function runtimePool() {
  if (pool) return pool;
  const { DATABASE_URL, DATABASE_SSL_CA_BASE64 } = readRuntimeEnv();
  const url = new URL(DATABASE_URL);
  if (!["127.0.0.1", "[::1]", "localhost"].includes(url.hostname) && url.searchParams.get("sslmode") !== "verify-full") {
    throw new ServiceProblem(503, "UNAVAILABLE", "The hosted database connection requires verified TLS.");
  }
  const options: pg.PoolConfig = { connectionString: DATABASE_URL, max: 4, connectionTimeoutMillis: 5000 };
  if (DATABASE_SSL_CA_BASE64) {
    if (url.searchParams.get("sslmode") !== "verify-full"
      || ["ssl", "sslcert", "sslkey", "sslrootcert"].some((key) => url.searchParams.has(key))) {
      throw new ServiceProblem(503, "UNAVAILABLE", "The database certificate configuration is invalid.");
    }
    // node-postgres replaces a supplied ssl object when the URL contains sslmode.
    url.searchParams.delete("sslmode");
    options.connectionString = url.toString();
    options.ssl = { ca: Buffer.from(DATABASE_SSL_CA_BASE64, "base64").toString("utf8"), rejectUnauthorized: true };
  }
  pool = new pg.Pool(options);
  pool.on("error", () => console.error(JSON.stringify({ event: "database_idle_connection_error" })));
  return pool;
}
