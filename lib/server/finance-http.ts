import "server-only";
import type { NextRequest } from "next/server";
import { filterSchema,exceptionListQuerySchema,idSchema } from "@/lib/contracts/base";
import { runtimePool } from "@/lib/db/runtime";
import { financialOverview,listExceptions,exceptionDetail } from "@/lib/services/finance";
import { getCommunications } from "@/lib/communications/service";
import { checked,handle,json,token,queryValues } from "./ingestion-http";

export function getOverview(request:NextRequest){
 return handle("financial-overview",async()=>json(await financialOverview(runtimePool(),token(request),checked(filterSchema,queryValues(request)))));
}
export function getExceptions(request:NextRequest){
 return handle("exception-list",async()=>json(await listExceptions(runtimePool(),token(request),checked(exceptionListQuerySchema,queryValues(request)))));
}
export function getException(request:NextRequest,params:Promise<{id:string}>){
 return handle("exception-detail",async()=>json(await exceptionDetail(runtimePool(),token(request),checked(idSchema,(await params).id))));
}

export function getExceptionCommunications(request:NextRequest,params:Promise<{id:string}>){
 return handle("exception-communications",async()=>json(await getCommunications(runtimePool(),token(request),checked(idSchema,(await params).id))));
}
