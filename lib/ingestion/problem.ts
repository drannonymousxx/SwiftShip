import type { ApiError } from "@/lib/contracts/base";

type Code = ApiError["error"]["code"];

export class ServiceProblem extends Error {
  constructor(
    readonly status: number,
    readonly code: Code,
    message: string,
    readonly retryAfter?: number,
    readonly issues?: ApiError["error"]["issues"],
  ) {
    super(message);
  }
}
