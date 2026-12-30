import "server-only";

import pg from "pg";
import { readRuntimeEnv } from "@/lib/server/env";
import { ServiceProblem } from "@/lib/ingestion/problem";

let pool: pg.Pool | undefined;

export function runtimePool() {
  if (pool) return pool;
  const { DATABASE_URL } = readRuntimeEnv();
  const url = new URL(DATABASE_URL);
  if (!["127.0.0.1", "[::1]", "localhost"].includes(url.hostname) && url.searchParams.get("sslmode") !== "verify-full") {
    throw new ServiceProblem(503, "UNAVAILABLE", "The hosted database connection requires verified TLS.");
  }
  pool = new pg.Pool({ connectionString: DATABASE_URL, max: 4, connectionTimeoutMillis: 5000 });
  pool.on("error", () => console.error(JSON.stringify({ event: "database_idle_connection_error" })));
  return pool;
}
