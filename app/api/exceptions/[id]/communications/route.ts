import { getExceptionCommunications } from "@/lib/server/finance-http";
import type { NextRequest } from "next/server";

export const runtime = "nodejs";
export function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  return getExceptionCommunications(request, context.params);
}
