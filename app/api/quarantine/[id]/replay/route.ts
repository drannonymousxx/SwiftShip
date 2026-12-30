import type { NextRequest } from "next/server";
import { getRepair, postRepair } from "@/lib/server/workflow-http";

export const runtime = "nodejs";
export function GET(request: NextRequest, context: RouteContext<"/api/quarantine/[id]/replay">) {
  return getRepair(request, context.params);
}
export function POST(request: NextRequest, context: RouteContext<"/api/quarantine/[id]/replay">) {
  return postRepair(request, context.params);
}
