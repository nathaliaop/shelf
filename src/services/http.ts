import type { z } from "zod";
import { t } from "@/i18n";
import { ReadableError, serverErrorText } from "@/i18n/errors";
import { errorSchema } from "./search/types";

/** Calls one of shelf's own API routes and checks the shape of the answer. */
export async function callApi<T extends z.ZodType>(path: string, schema: T, init?: RequestInit): Promise<z.infer<T>> {
  let response: Response;
  try {
    response = await fetch(path, { cache: "no-store", ...init });
  } catch {
    throw new ReadableError(t().errors.offline);
  }
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const failure = errorSchema.safeParse(body);
    throw new ReadableError(failure.success ? serverErrorText(failure.data.error, failure.data.service) : serverErrorText("unavailable"));
  }
  const answer = schema.safeParse(body);
  if (!answer.success) throw new ReadableError(serverErrorText("unavailable"));
  return answer.data;
}
