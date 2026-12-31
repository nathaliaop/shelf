import { z } from "zod";
import { userOf } from "@/server/accounts";
import { readPage, readSnapshot, versionOf, writeChanges } from "@/server/diary";
import { HttpError, respond } from "@/server/http";
import { changesSchema, tableSchema } from "@/services/sync/diaryApi";

const query = z.object({ table: tableSchema.optional(), after: z.string().default(""), all: z.literal("1").optional() });

/** Without a table, only which version the diary is at; with `all=1`, everything that fits in one answer. */
export const GET = (request: Request): Promise<Response> =>
  respond(async () => {
    const { id } = await userOf(request);
    const asked = query.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!asked.success) throw new HttpError(400, "bad_request");
    if (asked.data.all) return readSnapshot(id);
    return asked.data.table ? readPage(id, asked.data.table, asked.data.after) : { version: await versionOf(id) };
  });

export const POST = (request: Request): Promise<Response> =>
  respond(async () => {
    const { id } = await userOf(request);
    const body = changesSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) throw new HttpError(400, "bad_request");
    return { version: await writeChanges(id, body.data.changes) };
  });
