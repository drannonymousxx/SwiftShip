import "server-only";

import { randomUUID } from "node:crypto";
import { isIP } from "node:net";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { idempotencyKeySchema, idSchema } from "@/lib/contracts/base";
import { demoSessionSchema, ingestBodySchema } from "@/lib/contracts/operations";
import { runtimePool } from "@/lib/db/runtime";
import { verifiedBaseline } from "@/lib/ingestion/fixtures";
import { MAX_UPLOAD } from "@/lib/ingestion/parse";
import { ServiceProblem } from "@/lib/ingestion/problem";
import { ingestionPageSchema, listBatches, listQuarantine, quarantineDetail, rawDetail } from "@/lib/ingestion/read";
import { ingest, openDemo } from "@/lib/ingestion/service";
import { readRuntimeEnv } from "./env";

function config() {
  const { APP_ORIGIN: origin } = readRuntimeEnv();
  const url = new URL(origin);
  const local = process.env.VERCEL !== "1" && url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (!local && url.protocol !== "https:") {
    throw new ServiceProblem(503, "UNAVAILABLE", "The hosted application origin must use HTTPS.");
  }
  return { origin, local, cookie: local ? "swiftship_demo_local" : "__Host-swiftship_demo" };
}

function sameOrigin(request: NextRequest, origin: string) {
  if (request.headers.get("origin") !== origin) {
    throw new ServiceProblem(403, "ORIGIN_DENIED", "The request origin is not allowed.");
  }
}

function clientIdentity(request: NextRequest, local: boolean) {
  if (local) return "local-loopback";
  const address = request.headers.get("x-vercel-forwarded-for")?.trim();
  if (process.env.VERCEL !== "1" || !address || !isIP(address)) {
    throw new ServiceProblem(503, "UNAVAILABLE", "Demo creation requires the trusted deployment client address.");
  }
  return address;
}

export function checked<S extends z.ZodType>(schema: S, input: unknown): z.infer<S> {
  const result = schema.safeParse(input);
  if (!result.success) throw new ServiceProblem(400, "INVALID_INPUT", "The request does not match the expected format.",
    undefined, result.error.issues.map((issue) => ({ code: issue.code, path: issue.path.map(String).join(".") })));
  return result.data;
}

async function body(request: NextRequest, limit = MAX_UPLOAD) {
  const media = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  const encoding = request.headers.get("content-encoding");
  if (media !== "application/json" || (encoding && encoding !== "identity")) {
    throw new ServiceProblem(415, "UNSUPPORTED_MEDIA_TYPE", "Send an uncompressed application/json envelope.");
  }
  if (Number(request.headers.get("content-length")) > limit) {
    throw new ServiceProblem(413, "PAYLOAD_TOO_LARGE", "The request exceeds the allowed size.");
  }
  const reader = request.body?.getReader();
  if (!reader) throw new ServiceProblem(400, "INVALID_INPUT", "The JSON envelope is required.");
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const item = await reader.read();
      if (item.done) break;
      bytes += item.value.byteLength;
      if (bytes > limit) {
        void reader.cancel().catch(() => undefined);
        throw new ServiceProblem(413, "PAYLOAD_TOO_LARGE", "The request exceeds the allowed size.");
      }
      chunks.push(item.value);
    }
  } finally {
    reader.releaseLock();
  }
  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)));
  } catch {
    throw new ServiceProblem(400, "INVALID_INPUT", "The outer JSON envelope is malformed.");
  }
}

export async function mutationInput<S extends z.ZodType>(request: NextRequest, schema: S) {
  const settings = config();
  sameOrigin(request, settings.origin);
  const token = request.cookies.get(settings.cookie)?.value;
  if (!token) throw new ServiceProblem(401, "SESSION_REQUIRED", "Start or renew your demo session.");
  return { token, key: checked(idempotencyKeySchema, request.headers.get("idempotency-key")),
    body: checked(schema, await body(request, 16_384)) };
}

export function json(value: unknown, status = 200) {
  return NextResponse.json(value, { status, headers: { "Cache-Control": "private, no-store", Vary: "Cookie" } });
}

const transient = new Set(["08000", "08001", "08003", "08006", "57P01", "57P03", "53300",
  "40001", "40P01", "55P03", "57014", "ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "ENOTFOUND"]);
export async function handle(operation: string, run: () => Promise<NextResponse>) {
  try {
    return await run();
  } catch (error) {
    const correlationId = randomUUID();
    const code = (error as { code?: string })?.code ?? "";
    const problem = error instanceof ServiceProblem ? error
      : transient.has(code) || (error instanceof Error && error.message === "Connection terminated due to connection timeout")
        ? new ServiceProblem(503, "UNAVAILABLE", "The database is temporarily unavailable.")
        : new ServiceProblem(500, "INTERNAL", "The operation could not be completed.");
    if (problem.status >= 500) console.error(JSON.stringify({ operation, correlationId, code: problem.code }));
    const response = json({ error: { code: problem.code, message: problem.message, correlationId, issues: problem.issues } }, problem.status);
    if (problem.retryAfter) response.headers.set("Retry-After", String(problem.retryAfter));
    return response;
  }
}

export function postSession(request: NextRequest) {
  return handle("demo-session", async () => {
    const settings = config();
    sameOrigin(request, settings.origin);
    if (request.body) {
      const reader = request.body.getReader();
      try {
        for (;;) {
          const chunk = await reader.read();
          if (chunk.done) break;
          if (chunk.value.byteLength) {
            void reader.cancel().catch(() => undefined);
            throw new ServiceProblem(400, "INVALID_INPUT", "Session creation does not accept a request body.");
          }
        }
      } finally {
        reader.releaseLock();
      }
    }
    const result = await openDemo(runtimePool(), request.cookies.get(settings.cookie)?.value, clientIdentity(request, settings.local));
    const { asOf, expiresAt, seedVersion } = result.session;
    const response = json(demoSessionSchema.parse({ asOf, expiresAt, seedVersion }));
    if (result.newToken) {
      response.cookies.set(settings.cookie, result.newToken, {
        httpOnly: true, secure: !settings.local, sameSite: "lax", path: "/", expires: new Date(result.session.expiresAt),
      });
    }
    return response;
  });
}

export function postIngest(request: NextRequest) {
  return handle("ingest", async () => {
    const settings = config();
    sameOrigin(request, settings.origin);
    const token = request.cookies.get(settings.cookie)?.value;
    if (!token) throw new ServiceProblem(401, "SESSION_REQUIRED", "Start or renew your demo session.");
    const key = checked(idempotencyKeySchema, request.headers.get("idempotency-key"));
    const parsed = checked(ingestBodySchema, await body(request));
    const result = await ingest(runtimePool(), token, key, parsed.mode === "baseline" ? await verifiedBaseline() : [parsed]);
    const response = json(result.batch);
    response.headers.set("Idempotent-Replay", String(result.replayed));
    return response;
  });
}

export function token(request: NextRequest) {
  return request.cookies.get(config().cookie)?.value;
}

export function queryValues(request: NextRequest) {
  const values: Record<string, string> = Object.create(null);
  for (const [key, value] of request.nextUrl.searchParams) {
    if (Object.hasOwn(values, key)) throw new ServiceProblem(400, "INVALID_INPUT", "A query parameter was repeated.");
    values[key] = value;
  }
  return values;
}

function query(request: NextRequest) {
  return checked(ingestionPageSchema, queryValues(request));
}

export function getBatches(request: NextRequest) {
  return handle("list-batches", async () => json(await listBatches(runtimePool(), token(request), query(request))));
}

export function getQuarantine(request: NextRequest) {
  return handle("list-quarantine", async () => json(await listQuarantine(runtimePool(), token(request), query(request))));
}

export function getQuarantineDetail(request: NextRequest, params: Promise<{ id: string }>) {
  return handle("quarantine-detail", async () =>
    json(await quarantineDetail(runtimePool(), token(request), checked(idSchema, (await params).id))));
}

export function getRawDetail(request: NextRequest, params: Promise<{ id: string }>) {
  return handle("raw-detail", async () =>
    json(await rawDetail(runtimePool(), token(request), checked(idSchema, (await params).id))));
}
