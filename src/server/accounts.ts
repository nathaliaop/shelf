import { createHash } from "node:crypto";
import { betterAuth } from "better-auth";
import { ACCOUNT_KEYS } from "@/services/sync/accountKeys";
import { database } from "./db";
import { HttpError } from "./http";

/** Without all of these nobody can sign in, and shelf works on the device alone. */
export const missingAccountKeys = (): string[] => ACCOUNT_KEYS.filter((name) => !process.env[name]);
export const hasAccounts = (): boolean => missingAccountKeys().length === 0;

const mayEnter = (email: string): boolean => (process.env.ADMIN_EMAILS ?? "").toLowerCase().split(/[\s,;]+/).includes(email.toLowerCase());

const make = () =>
  betterAuth({
    database: database(),
    // One secret does for both jobs, but neither can be worked out from the other's use of it.
    secret: createHash("sha256").update(`shelf sessions:${process.env.CRON_SECRET}`).digest("hex"),
    baseURL: process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined),
    socialProviders: { google: { clientId: process.env.GOOGLE_CLIENT_ID ?? "", clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "", prompt: "select_account" } },
    session: { expiresIn: 60 * 60 * 24 * 90, updateAge: 60 * 60 * 24, cookieCache: { enabled: true, maxAge: 300 } },
    databaseHooks: {
      user: {
        create: {
          // False means no account is made, and the browser goes back to shelf with an error in the address.
          before: async (user) => (user.emailVerified && mayEnter(user.email) ? undefined : false),
        },
      },
    },
    telemetry: { enabled: false },
  });

let auth: ReturnType<typeof make> | undefined;
export const accounts = (): ReturnType<typeof make> => (auth ??= make());
/** Tests change the settings between one and the next. */
export const forgetAccounts = (): void => void (auth = undefined);

/** Who is asking. Taking an address off the list shuts its account out too. */
export async function userOf(request: Request): Promise<{ id: string; email: string }> {
  if (!hasAccounts()) throw new HttpError(503, "needs_key", "shelf");
  const session = await accounts().api.getSession({ headers: request.headers });
  if (!session || !mayEnter(session.user.email)) throw new HttpError(401, "sign_in");
  return { id: session.user.id, email: session.user.email };
}

/** With accounts on, only signed-in people may spend the server's API quota. */
export async function requireUser(request: Request): Promise<void> {
  if (hasAccounts()) await userOf(request);
}
