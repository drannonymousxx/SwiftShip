import { defineConfig } from "@playwright/test";

const configured = process.env.SWIFTSHIP_PUBLIC_URL;
if (!configured) throw new Error("Set SWIFTSHIP_PUBLIC_URL to the canonical HTTPS application origin");
const url = new URL(configured);
if (url.protocol !== "https:" || url.origin !== configured) {
  throw new Error("SWIFTSHIP_PUBLIC_URL must be the canonical HTTPS application origin");
}
export default defineConfig({
  testDir: "./tests/hosted",
  timeout: 180_000,
  workers: 1,
  reporter: "list",
  use: { baseURL: url.origin, trace: "off" },
});
