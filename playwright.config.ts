import { defineConfig } from "@playwright/test";

const host = "127.0.0.1";
const port = Number(process.env.SWIFTSHIP_E2E_PORT ?? "3100");
if (!Number.isInteger(port) || port < 1024 || port > 65535) {
  throw new Error("SWIFTSHIP_E2E_PORT must be a valid non-privileged port");
}

const configured = process.env.SWIFTSHIP_PUBLIC_URL;
const publicUrl = configured ? new URL(configured) : undefined;
if (publicUrl && (publicUrl.protocol !== "https:" || publicUrl.origin !== configured)) {
  throw new Error("SWIFTSHIP_PUBLIC_URL must be the canonical HTTPS application origin");
}
const baseURL = publicUrl?.origin ?? `http://${host}:${port}`;

export default defineConfig({
  testDir: "./tests/e2e",
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  timeout: publicUrl ? 180_000 : 90_000,
  expect: { timeout: publicUrl ? 15_000 : 5_000 },
  use: {
    baseURL,
    trace: "retain-on-failure",
    channel: process.env.PLAYWRIGHT_CHANNEL === "chrome" ? "chrome" : undefined,
  },
  webServer: publicUrl ? undefined : {
    command: `npm run start -- --hostname ${host} --port ${port}`,
    url: baseURL,
    timeout: 60_000,
    env: { APP_ORIGIN: baseURL },
  },
});
