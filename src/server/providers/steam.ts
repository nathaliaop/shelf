import { z } from "zod";
import { toIso } from "@/domain/dates";
import type { Locale } from "@/i18n";
import type { SteamAchievements, SteamGame } from "@/services/imports/steam";
import { getJson, HttpError, requireKey } from "../http";

const STEAM_LANGUAGE: Record<Locale, string> = { en: "english", pt: "brazilian" };
const API = "https://api.steampowered.com";
const address = (path: string, params: Record<string, string>, withKey = true): URL => {
  const url = new URL(API + path);
  url.search = new URLSearchParams({ ...params, format: "json", ...(withKey ? { key: requireKey("Steam", "STEAM_API_KEY") } : {}) }).toString();
  return url;
};

const ownedSchema = z.object({
  response: z.object({
    games: z
      .array(z.object({ appid: z.number(), name: z.string(), playtime_forever: z.number(), playtime_deck_forever: z.number().default(0), rtime_last_played: z.number().optional() }))
      .optional(),
  }),
});

const kindsSchema = z.object({
  response: z.object({ store_items: z.array(z.object({ appid: z.number().optional(), type: z.number().optional() })).default([]) }),
});
/** What the store calls a program, like Wallpaper Engine or RPG Maker. */
const PROGRAM = 6;
const IDS_AT_ONCE = 100;

/** Which of these are programs. The store not answering is no reason to hold back the games. */
async function programsAmong(appIds: number[]): Promise<Set<number>> {
  const parts = Array.from({ length: Math.ceil(appIds.length / IDS_AT_ONCE) }, (_, i) => appIds.slice(i * IDS_AT_ONCE, (i + 1) * IDS_AT_ONCE));
  const found = await Promise.all(
    parts.map((part) => {
      const input = { ids: part.map((appid) => ({ appid })), context: { language: "english", country_code: "US" }, data_request: {} };
      return getJson("Steam", address("/IStoreBrowseService/GetItems/v1/", { input_json: JSON.stringify(input) }, false), kindsSchema).catch(() => null);
    }),
  );
  return new Set(found.flatMap((f) => f?.response.store_items ?? []).flatMap((i) => (i.type === PROGRAM && i.appid ? [i.appid] : [])));
}

export async function steamGames(steamId: string): Promise<SteamGame[]> {
  const url = address("/IPlayerService/GetOwnedGames/v1/", { steamid: steamId, include_appinfo: "true", include_played_free_games: "true" });
  const { response } = await getJson("Steam", url, ownedSchema);
  if (!response.games) throw new HttpError(403, "steam_private", "Steam");
  const programs = await programsAmong(response.games.filter((g) => g.playtime_forever > 0).map((g) => g.appid));
  return response.games.filter((g) => !programs.has(g.appid)).map((g) => ({
    appId: String(g.appid),
    name: g.name,
    playtimeMins: g.playtime_forever,
    deckMins: g.playtime_deck_forever,
    lastPlayed: g.rtime_last_played || null,
  }));
}

const playerSchema = z.object({
  playerstats: z.object({ achievements: z.array(z.object({ apiname: z.string(), achieved: z.number(), unlocktime: z.number().optional() })).optional() }),
});
const gameSchema = z.object({
  game: z.object({
    availableGameStats: z
      .object({
        achievements: z
          .array(z.object({ name: z.string(), displayName: z.string(), description: z.string().optional(), icon: z.string().optional() }))
          .optional(),
      })
      .optional(),
  }),
});
const raritySchema = z.object({
  achievementpercentages: z.object({ achievements: z.array(z.object({ name: z.string(), percent: z.coerce.number() })) }),
});

export async function steamAchievements(steamId: string, appId: string, language: Locale): Promise<SteamAchievements> {
  const schema = await getJson("Steam", address("/ISteamUserStats/GetSchemaForGame/v2/", { appid: appId, l: STEAM_LANGUAGE[language] }), gameSchema);
  const list = schema.game.availableGameStats?.achievements ?? [];
  if (!list.length) return [];
  const [player, rarity] = await Promise.all([
    getJson("Steam", address("/ISteamUserStats/GetPlayerAchievements/v1/", { steamid: steamId, appid: appId }), playerSchema),
    // Rarity is a nicety: the list is still useful without it.
    getJson("Steam", address("/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/", { gameid: appId }, false), raritySchema).catch(() => null),
  ]);
  const mine = new Map(player.playerstats.achievements?.map((a) => [a.apiname, a]));
  const percent = new Map(rarity?.achievementpercentages.achievements.map((a) => [a.name, a.percent]));
  return list.map((a) => {
    const own = mine.get(a.name);
    const unlocked = own?.achieved === 1;
    return {
      id: a.name,
      name: a.displayName,
      description: a.description ?? "",
      iconUrl: a.icon ?? null,
      rarity: percent.get(a.name) ?? null,
      unlocked,
      unlockedAt: unlocked && own?.unlocktime ? toIso(new Date(own.unlocktime * 1000)) : null,
    };
  });
}
