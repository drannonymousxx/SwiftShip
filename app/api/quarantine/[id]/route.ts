import type { NextRequest } from "next/server";

import { getQuarantineDetail } from "@/lib/server/ingestion-http";

export const runtime = "nodejs";

export function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  return getQuarantineDetail(request, context.params);
}
