import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

export default defineConfig({
  ...base,
  testDir: "./tests/workflows",
  timeout: 180_000,
  expect: { timeout: 20_000 },
  workers: 1,
  use: { ...base.use, trace: "off" },
});
