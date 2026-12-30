import pg from "pg";

export async function openDatabase(variable) {
  const connectionString = process.env[variable];
  if (!connectionString?.startsWith("postgresql://") && !connectionString?.startsWith("postgres://")) {
    throw new Error(`Set ${variable} to the intended PostgreSQL connection URL`);
  }
  const client = new pg.Client({
    connectionString,
    connectionTimeoutMillis: 10_000,
    application_name: "swiftship-phase01",
  });
  await client.connect();
  try {
    await client.query("SET TIME ZONE 'UTC'");
    if (variable === "TEST_DATABASE_URL") {
      const { rows: [database] } = await client.query("SELECT current_database() AS name");
      if (!database.name.endsWith("_test")) {
        throw new Error("Phase 01 seed and integration commands require a dedicated database ending in _test");
      }
    }
    return client;
  } catch (error) {
    await client.end();
    throw error;
  }
}

export async function transaction(client, work) {
  await client.query("BEGIN");
  try {
    const result = await work();
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}
