import { FatalError } from "workflow";

import { ApiRequestError } from "@/lib/api";

const TRANSIENT_CLIENT_STATUSES = new Set([408, 429]);

function isFinalApiError(error: unknown) {
  return (
    error instanceof ApiRequestError &&
    error.status >= 400 &&
    error.status < 500 &&
    !TRANSIENT_CLIENT_STATUSES.has(error.status)
  );
}

export function isNotFoundError(error: unknown) {
  return error instanceof ApiRequestError && error.status === 404;
}

export function toStepError(error: unknown, message: string) {
  return isFinalApiError(error) ? new FatalError(message) : new Error(message, { cause: error });
}
