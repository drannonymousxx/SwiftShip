import "server-only";
import { z } from "zod";

const postgresUrl = z.url({ protocol: /^postgres(?:ql)?$/ });
const appOrigin = z.url({ protocol: /^https?$/ }).refine(
  (value) => new URL(value).origin === value,
  "Expected a canonical origin without a path or trailing slash",
);

const runtimeEnvSchema = z.object({
  DATABASE_URL: postgresUrl,
  APP_ORIGIN: appOrigin,
});

export function readRuntimeEnv() {
  const result = runtimeEnvSchema.safeParse(process.env);
  if (!result.success) {
    const invalidKeys = result.error.issues.map((issue) => issue.path.join("."));
    throw new Error(`Invalid server configuration: ${invalidKeys.join(", ")}`);
  }
  return result.data;
}
