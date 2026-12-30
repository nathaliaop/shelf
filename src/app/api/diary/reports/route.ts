import { userOf } from "@/server/accounts";
import { readReports } from "@/server/diary";
import { HttpError, respond } from "@/server/http";
import { seenSchema } from "@/services/sync/diaryApi";

/** A POST only because the list of what was seen can be long. It changes nothing. */
export const POST = (request: Request): Promise<Response> =>
  respond(async () => {
    const { id } = await userOf(request);
    const body = seenSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) throw new HttpError(400, "bad_request");
    return readReports(id, body.data.seen);
  });
