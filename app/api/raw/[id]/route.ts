import type { NextRequest } from "next/server";

import { getRawDetail } from "@/lib/server/ingestion-http";

export const runtime = "nodejs";

export function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  return getRawDetail(request, context.params);
}
