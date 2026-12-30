import type { z } from "zod";
import type { ServerError } from "@/i18n/errors";

export class HttpError extends Error {
  override name = "HttpError";
  readonly status: number;
  readonly code: ServerError;
  readonly service: string;
  constructor(status: number, code: ServerError, service = "") {
    super(`${service} ${code}`.trim());
    this.status = status;
    this.code = code;
    this.service = service;
  }
}

/** Fetches JSON from a provider and checks it. Keys never appear in the errors sent to the browser. */
export async function getJson<T extends z.ZodType>(name: string, url: string | URL, schema: T, init?: RequestInit): Promise<z.infer<T>> {
  let response: Response;
  try {
    response = await fetch(url, { ...init, signal: AbortSignal.timeout(10_000) });
  } catch {
    throw new HttpError(502, "unavailable", name);
  }
  if (response.status === 429) throw new HttpError(429, "slow_down", name);
  if (!response.ok) throw new HttpError(502, "unavailable", name);
  const parsed = schema.safeParse(await response.json().catch(() => null));
  if (!parsed.success) throw new HttpError(502, "unexpected", name);
  return parsed.data;
}

export function requireKey(name: string, variable: string): string {
  const key = process.env[variable];
  if (!key) {
    console.warn(`${name} needs ${variable}. See .env.example.`);
    throw new HttpError(503, "needs_key", name);
  }
  return key;
}

/** Answers in JSON, turning failures into plain errors. */
export async function respond(work: () => Promise<object>): Promise<Response> {
  try {
    return Response.json(await work());
  } catch (error) {
    if (error instanceof HttpError) return Response.json({ error: error.code, service: error.service }, { status: error.status });
    console.error(error);
    return Response.json({ error: "internal" }, { status: 500 });
  }
}

/** Wraps a GET route: checks the caller and the query. */
export const route =
  <Q extends z.ZodType>(query: Q, handler: (query: z.infer<Q>) => Promise<object>) =>
  (request: Request): Promise<Response> =>
    respond(async () => {
      const { requireUser } = await import("./accounts");
      await requireUser(request);
      const parsed = query.safeParse(Object.fromEntries(new URL(request.url).searchParams));
      if (!parsed.success) throw new HttpError(400, "bad_request");
      return handler(parsed.data);
    });
