import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";

import { transaction } from "./db-connect.mjs";

const dir = new URL("../supabase/migrations/", import.meta.url);
const migrationName = /^\d{14}_[a-z0-9_]+\.sql$/;

export async function migrate(client) {
  const filenames = (await readdir(dir)).filter((name) => name.endsWith(".sql")).sort();
  if (filenames.length === 0 || filenames.some((name) => !migrationName.test(name))) {
    throw new Error("Expected timestamped SQL migrations");
  }
  const migrations = new Map();
  for (const name of filenames) {
    const version = name.slice(0, 14);
    if (migrations.has(version)) throw new Error(`Duplicate migration version: ${version}`);
    const sql = await readFile(new URL(name, dir));
    migrations.set(version, { name, sql: sql.toString("utf8"), sha: createHash("sha256").update(sql).digest("hex") });
  }

  await client.query("SET lock_timeout = '15s'");
  await client.query("SELECT pg_advisory_lock(1414090053, 101)");
  try {
    await client.query(`
      CREATE SCHEMA IF NOT EXISTS swiftship_meta;
      REVOKE ALL ON SCHEMA swiftship_meta FROM PUBLIC;
      CREATE TABLE IF NOT EXISTS swiftship_meta.migrations (
        version text PRIMARY KEY,
        name text NOT NULL UNIQUE,
        sha256 text NOT NULL CHECK (sha256 ~ '^[a-f0-9]{64}$'),
        applied_at timestamptz NOT NULL DEFAULT clock_timestamp()
      );
    `);
    const { rows } = await client.query(
      "SELECT version, name, sha256 FROM swiftship_meta.migrations ORDER BY version",
    );
    for (const row of rows) {
      const file = migrations.get(row.version);
      if (file?.name !== row.name || file.sha !== row.sha256) {
        throw new Error(`Applied migration differs from source: ${row.version}`);
      }
    }
    const latest = rows.at(-1)?.version ?? "";
    const pending = [...migrations].filter(([version]) => !rows.some((row) => row.version === version));
    if (pending.some(([version]) => version < latest)) {
      throw new Error("Migration history has an out-of-order gap");
    }
    for (const [version, { name, sql, sha }] of pending) {
      await transaction(client, async () => {
        await client.query(sql);
        await client.query(
          "INSERT INTO swiftship_meta.migrations (version, name, sha256) VALUES ($1, $2, $3)",
          [version, name, sha],
        );
      });
      console.log(`Applied ${name}`);
    }
    console.log(`${pending.length} applied, ${rows.length} already verified`);
  } finally {
    await client.query("SELECT pg_advisory_unlock(1414090053, 101)");
  }
}
