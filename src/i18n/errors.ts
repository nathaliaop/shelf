import { t } from ".";

/** What can go wrong on the server, by name. The browser puts it into words, in the reader's language. */
export const SERVER_ERRORS = ["unavailable", "slow_down", "unexpected", "needs_key", "sign_in", "bad_request", "not_listed", "steam_private", "internal"] as const;
export type ServerError = (typeof SERVER_ERRORS)[number];

/** An error whose message is ready to be read by a person. */
export class ReadableError extends Error {
  override name = "ReadableError";
}

export function serverErrorText(code: ServerError, service = ""): string {
  const text = t().errors[code];
  return typeof text === "string" ? text : text(service);
}

/** Readable errors speak for themselves. Anything else gets the fallback, and its details go to the console. */
export function errorText(error: unknown, fallback = t().errors.generic): string {
  if (error instanceof ReadableError) return error.message;
  console.error(error);
  return fallback;
}
