import { readFile } from "node:fs/promises";
import path from "node:path";

import { z } from "zod";
import { digest } from "@/lib/db/scoped";
import type { Feed } from "./parse";

const paths = [
  { source: "erp", format: "csv", file: "data/seeds/raw/erp-orders.csv" },
  { source: "tracking", format: "json", file: "data/seeds/raw/tracking-webhooks.json" },
  { source: "billing", format: "csv", file: "data/seeds/raw/billing-invoices.csv" },
] as const;
const manifestSchema = z.object({ file_sha256: z.record(z.string(), z.string().regex(/^[a-f0-9]{64}$/)) });
const manifestPath = "data/seeds/manifest.json";

async function baselineFiles(): Promise<Feed[]> {
  const manifest = manifestSchema.parse(JSON.parse(await readFile(path.join(process.cwd(), manifestPath), "utf8")));
  return Promise.all(paths.map(async ({ source, format, file }) => {
    const bytes = await readFile(path.join(process.cwd(), file));
    if (digest(bytes).toString("hex") !== manifest.file_sha256[file]) throw new Error("Baseline checksum mismatch");
    return { source, format, content: new TextDecoder("utf-8", { fatal: true }).decode(bytes), trustedFixture: true };
  }));
}

let baseline: Promise<Feed[]> | undefined;
export function verifiedBaseline() {
  baseline ??= baselineFiles().catch((error: unknown) => { baseline = undefined; throw error; });
  return baseline;
}
