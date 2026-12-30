import { parse as parseCsv } from "csv-parse/sync";
import { parseTree, printParseErrorCode, type Node, type ParseError } from "jsonc-parser";

import type { Source } from "@/lib/contracts/base";
import { ServiceProblem } from "./problem";

export const MAX_UPLOAD = 1_048_576;
const MAX_OCCURRENCE = 16_384;
const MAX_RECORDS = 2_000;

export type Feed = Readonly<{
  source: Source;
  format: "csv" | "json";
  content: string;
  trustedFixture?: boolean;
}>;

export type RowIssue = Readonly<{ code: string; fieldPath: string | null; reason: string }>;
export type Occurrence = Readonly<{
  raw: string;
  fields: Readonly<Record<string, unknown>>;
  numeric: ReadonlySet<string>;
  issue?: RowIssue;
}>;
export type ParsedFeed = Readonly<{ rows: Occurrence[]; fileIssue?: RowIssue }>;

function fileFailure(raw: string, code: string, reason: string): ParsedFeed {
  const issue = { code, fieldPath: null, reason };
  return { rows: [{ raw, fields: {}, numeric: new Set(), issue }], fileIssue: issue };
}

function bounded(rows: Occurrence[]): ParsedFeed {
  if (rows.length > MAX_RECORDS) {
    throw new ServiceProblem(413, "PAYLOAD_TOO_LARGE", "One source file may contain at most 2,000 records.");
  }
  return {
    rows: rows.map((row) => Buffer.byteLength(row.raw) <= MAX_OCCURRENCE ? row : {
      ...row,
      issue: { code: "RECORD_TOO_LARGE", fieldPath: null, reason: "Source occurrence exceeds 16 KiB." },
    }),
  };
}

function jsonRow(content: string, node: Node): Occurrence {
  const raw = content.slice(node.offset, node.offset + node.length);
  const numeric = new Set<string>();
  if (node.type !== "object") {
    return { raw, fields: {}, numeric, issue: {
      code: "EXPECTED_OBJECT", fieldPath: null, reason: "A JSON array entry must be an object.",
    } };
  }
  const fields: Record<string, unknown> = Object.create(null);
  for (const property of node.children ?? []) {
    const [key, value] = property.children ?? [];
    if (!key || !value) throw new Error("JSON parser returned an incomplete property");
    const name = key.value as string;
    if (Object.hasOwn(fields, name)) {
      return { raw, fields, numeric, issue: {
        code: "DUPLICATE_FIELD", fieldPath: null, reason: "A JSON object repeats a field name.",
      } };
    }
    if (value.type === "number") {
      numeric.add(name);
      fields[name] = content.slice(value.offset, value.offset + value.length);
    } else {
      // Nested values are outside every source schema. Keep their original syntax in raw.
      fields[name] = value.type === "object" || value.type === "array" ? {} : value.value;
    }
  }
  return { raw, fields, numeric };
}

type CsvEntry = { raw: string; record: string[]; info: { bytes: number } };

function parseCommaSeparated(content: string): ParsedFeed {
  let entries: CsvEntry[];
  try {
    // The library's sync overload types plain rows even when metadata wrapping is enabled.
    entries = parseCsv(content, { bom: true, info: true, raw: true, relax_column_count: true, to: MAX_RECORDS + 2 }) as unknown as CsvEntry[];
  } catch (error) {
    const failure = error as { code?: string; lines?: number };
    const code = failure.code && /^CSV_[A-Z_]+$/.test(failure.code) ? failure.code : "CSV_SYNTAX";
    const location = failure.lines ? ` near line ${failure.lines}` : "";
    return fileFailure(content, code, `CSV syntax error (${code})${location}.`);
  }
  const [header, ...records] = entries;
  if (!header || header.record.some((field) => field.trim().length === 0)
      || new Set(header.record.map((field) => field.trim())).size !== header.record.length) {
    return fileFailure(content, "INVALID_CSV_HEADER", "CSV requires a nonempty header with unique field names.");
  }
  const input = Buffer.from(content);
  let offset = header.info.bytes;
  return bounded(records.map((entry) => {
    const raw = input.subarray(offset, entry.info.bytes).toString("utf8");
    offset = entry.info.bytes;
    const fields = Object.fromEntries(header.record.map((name, index) => [name.trim(), entry.record[index]]));
    return {
      raw, fields, numeric: new Set<string>(),
      issue: entry.record.length === header.record.length ? undefined : {
        code: "CSV_COLUMN_COUNT", fieldPath: null,
        reason: `CSV occurrence contains ${entry.record.length} columns; the header defines ${header.record.length}.`,
      },
    };
  }));
}

function checkJsonBounds(text: string) {
  let depth = 0, separators = 0;
  let quoted = false;
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (quoted && char === "\\") {
      index++;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (!quoted) {
      if (char === "{" || char === "[") depth++;
      if (char === "}" || char === "]") depth--;
      if (depth > 32) return true;
      if (depth === 1 && char === "," && ++separators >= MAX_RECORDS) {
        throw new ServiceProblem(413, "PAYLOAD_TOO_LARGE", "One source file may contain at most 2,000 records.");
      }
    }
  }
  return false;
}

export function parseFeed(feed: Feed): ParsedFeed {
  if (Buffer.byteLength(feed.content) > MAX_UPLOAD) {
    throw new ServiceProblem(413, "PAYLOAD_TOO_LARGE", "Source content exceeds 1 MiB.");
  }
  if (feed.source === "tracking" && feed.format !== "json") {
    throw new ServiceProblem(415, "UNSUPPORTED_MEDIA_TYPE", "Tracking feeds must be JSON arrays.");
  }
  if (feed.content.includes("\0") || !feed.content.isWellFormed()) {
    return fileFailure("utf16le-base64:" + Buffer.from(feed.content, "utf16le").toString("base64"),
      "UNSUPPORTED_TEXT_ENCODING", "Source contains a NUL or an unpaired Unicode surrogate. Raw evidence is encoded reversibly.");
  }
  if (feed.format === "csv") return parseCommaSeparated(feed.content);

  if (checkJsonBounds(feed.content)) {
    return fileFailure(feed.content, "JSON_NESTING_LIMIT", "JSON exceeds the supported nesting depth of 32.");
  }
  const errors: ParseError[] = [];
  const root = parseTree(feed.content, errors, { allowTrailingComma: false, disallowComments: true });
  if (errors.length || !root) {
    const error = errors[0];
    const detail = error ? `${printParseErrorCode(error.error)} at character ${error.offset + 1}` : "empty document";
    return fileFailure(feed.content, "JSON_SYNTAX", `Invalid JSON: ${detail}.`);
  }
  if (root.type !== "array") {
    return fileFailure(feed.content, "EXPECTED_ARRAY", "A JSON feed must contain an array of records.");
  }
  return bounded((root.children ?? []).map((entry) => jsonRow(feed.content, entry)));
}
