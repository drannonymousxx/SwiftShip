import type { NextRequest } from "next/server";
import { getActions, postAction } from "@/lib/server/workflow-http";

export const runtime = "nodejs";
export function GET(request: NextRequest, context: RouteContext<"/api/exceptions/[id]/actions">) {
  return getActions(request, context.params);
}
export function POST(request: NextRequest, context: RouteContext<"/api/exceptions/[id]/actions">) {
  return postAction(request, context.params);
}
