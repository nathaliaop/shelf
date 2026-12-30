import { timingSafeEqual } from "node:crypto";
import { HttpError, respond } from "@/server/http";
import { sendWeeklyBackups } from "@/server/weeklyBackup";

export const maxDuration = 60;

/** Only Vercel's schedule knows the secret (see vercel.json). */
function isSchedule(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return Boolean(secret) && given.length === expected.length && timingSafeEqual(given, expected);
}

export const GET = (request: Request): Promise<Response> =>
  respond(async () => {
    if (!isSchedule(request)) throw new HttpError(401, "sign_in");
    const result = await sendWeeklyBackups();
    if (result.failed) throw new HttpError(502, "unavailable", "Resend");
    return result;
  });
