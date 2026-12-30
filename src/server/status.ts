import { missingAccountKeys } from "./accounts";
import { query } from "./db";

type Answer = "ok" | "missing" | string;

const ask = (url: string, headers: Record<string, string> = {}): Promise<Response> => fetch(url, { headers, signal: AbortSignal.timeout(8000), cache: "no-store" });
const refused = "the key was refused";
const works = async (url: string, headers?: Record<string, string>): Promise<Answer> => {
  const { ok, status } = await ask(url, headers);
  return ok ? "ok" : status === 401 || status === 403 ? refused : `answered ${status}`;
};

async function diary(): Promise<Answer> {
  if (!process.env.DATABASE_URL) return "missing";
  // The build prepares the database, so it is only behind if that step was skipped.
  const [table] = await query<{ there: boolean }>("select to_regclass('diary_versions') is not null as there");
  return table?.there ? "ok" : "deploy again to prepare the database";
}

async function signIn(): Promise<Answer> {
  const missing = missingAccountKeys();
  return missing.length ? `missing ${missing.join(", ")}` : "ok";
}

const withKey = (name: string, check: (key: string) => Promise<Answer>) => async (): Promise<Answer> => {
  const key = process.env[name];
  return key ? check(key) : "missing";
};

const CHECKS: Record<string, () => Promise<Answer>> = {
  signIn,
  database: diary,
  moviesAndTv: withKey("TMDB_API_KEY", (key) =>
    key.startsWith("ey") ? works("https://api.themoviedb.org/3/configuration", { Authorization: `Bearer ${key}` }) : works(`https://api.themoviedb.org/3/configuration?api_key=${encodeURIComponent(key)}`),
  ),
  games: withKey("RAWG_API_KEY", (key) => works(`https://api.rawg.io/api/games?page_size=1&key=${encodeURIComponent(key)}`)),
  steam: withKey("STEAM_API_KEY", (key) => works(`https://api.steampowered.com/ISteamWebAPIUtil/GetSupportedAPIList/v1/?key=${encodeURIComponent(key)}`)),
  // A key that may only send is refused everything else, so whether it works shows with the first email.
  backupEmail: async () => (process.env.RESEND_API_KEY && process.env.CRON_SECRET ? "ok" : "missing"),
};

const KEEP_MS = 60_000;
let last: { at: number; answer: Promise<Record<string, Answer>> } | undefined;

/** Which services are ready. Says nothing of the keys themselves, and asks at most once a minute. */
export function status(): Promise<Record<string, Answer>> {
  if (!last || Date.now() - last.at > KEEP_MS) {
    const all = Object.entries(CHECKS).map(async ([name, check]) => [name, await check().catch(() => "did not answer")] as const);
    last = { at: Date.now(), answer: Promise.all(all).then((entries) => Object.fromEntries(entries)) };
  }
  return last.answer;
}
