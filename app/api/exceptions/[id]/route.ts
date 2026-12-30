import type { NextRequest } from "next/server";
import { getException } from "@/lib/server/finance-http";
export const runtime="nodejs";
export function GET(request:NextRequest, context:{params:Promise<{id:string}>}){
 return getException(request,context.params);
}
