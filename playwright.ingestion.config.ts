import { defineConfig } from "@playwright/test";

const admin = process.env.TEST_DATABASE_URL;
const runtime = process.env.INGESTION_TEST_DATABASE_URL;
if (!admin || !runtime || !new URL(admin).pathname.endsWith("_test") ||
    new URL(admin).pathname !== new URL(runtime).pathname ||
    new URL(admin).host !== new URL(runtime).host) {
  throw new Error("Set the owner and restricted connection URLs for the same isolated _test database");
}

const baseURL = "http://127.0.0.1:3102";
export default defineConfig({
  testDir: "./tests/api",
  workers: 1,
  timeout: 60_000,
  reporter: "list",
  use: { baseURL, trace: "off" },
  webServer: {
    command: "npm run start -- --hostname 127.0.0.1 --port 3102",
    url: baseURL,
    timeout: 60_000,
    env: { DATABASE_URL: runtime, APP_ORIGIN: baseURL, NEXT_TELEMETRY_DISABLED: "1" },
  },
});
