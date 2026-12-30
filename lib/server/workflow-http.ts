import "server-only";

import type { NextRequest } from "next/server";
import { idSchema } from "@/lib/contracts/base";
import { actionRequestSchema, replayBodySchema, simulateBodySchema } from "@/lib/contracts/operations";
import { runtimePool } from "@/lib/db/runtime";
import { repairContext, replayCorrection, validateCorrection } from "@/lib/ingestion/repair";
import { simulateDirtyFeed } from "@/lib/ingestion/simulate";
import { actionHistory, applyAction } from "@/lib/services/actions";
import { checked, handle, json, mutationInput, token } from "./ingestion-http";

type Params = Promise<{ id: string }>;
const recordId = async (params: Params) => checked(idSchema, (await params).id);

function mutationResponse<T>({ result, replayed }: { result: T; replayed: boolean }) {
  const response = json(result);
  response.headers.set("Idempotent-Replay", String(replayed));
  return response;
}

export function getRepair(request: NextRequest, params: Params) {
  return handle("quarantine-repair", async () =>
    json(await repairContext(runtimePool(), token(request), await recordId(params))));
}

export function postRepair(request: NextRequest, params: Params) {
  return handle("quarantine-replay", async () => {
    const input = await mutationInput(request, replayBodySchema);
    const id = await recordId(params);
    if (input.body.validateOnly) {
      return json(await validateCorrection(runtimePool(), input.token, id, input.body.correction));
    }
    return mutationResponse(await replayCorrection(runtimePool(), input.token, id, input.key, input.body.correction));
  });
}

export function postSimulation(request: NextRequest) {
  return handle("simulate-dirty-feed", async () => {
    const input = await mutationInput(request, simulateBodySchema);
    return mutationResponse(await simulateDirtyFeed(runtimePool(), input.token, input.key));
  });
}

export function getActions(request: NextRequest, params: Params) {
  return handle("list-exception-actions", async () =>
    json(await actionHistory(runtimePool(), token(request), await recordId(params))));
}

export function postAction(request: NextRequest, params: Params) {
  return handle("exception-action", async () => {
    const input = await mutationInput(request, actionRequestSchema);
    return mutationResponse(await applyAction(runtimePool(), input.token, await recordId(params), input.key, input.body));
  });
}
