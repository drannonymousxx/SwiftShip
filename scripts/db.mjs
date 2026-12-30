import { openDatabase, transaction } from "./db-connect.mjs";
import { seedCanonical, seedPolicy } from "./db-canonical-seed.mjs";
import { migrate } from "./db-migrate.mjs";

async function main() {
  const operation = process.argv[2];
  if (!["migrate", "policy", "seed"].includes(operation) || process.argv.length !== 3) {
    throw new Error("Usage: node scripts/db.mjs migrate|policy|seed");
  }
  const variable = ["migrate", "policy"].includes(operation) && process.env.DIRECT_DATABASE_URL
    ? "DIRECT_DATABASE_URL"
    : "TEST_DATABASE_URL";
  const client = await openDatabase(variable);
  try {
    const { rows: [environment] } = await client.query(
      "SELECT current_database() AS database, current_setting('server_version') AS version",
    );
    console.log(JSON.stringify(environment));
    if (operation === "migrate") {
      await migrate(client);
    } else if (operation === "policy") {
      await transaction(client, () => seedPolicy(client));
      console.log("Verified synthetic policy swiftship-demo-v1. No source records loaded.");
    } else {
      const result = await transaction(client, () => seedCanonical(client));
      console.log(JSON.stringify({ mode: "canonical test bootstrap", ...result }));
    }
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(`Database command failed${error.code ? ` [${error.code}]` : ""}: ${error.message.replace(
    /postgres(?:ql)?:\/\/[^\s]+/gi, "[redacted database URL]",
  )}`);
  process.exitCode = 1;
});
