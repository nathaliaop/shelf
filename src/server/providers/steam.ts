import { z } from "zod";
import { toIso } from "@/domain/dates";
import { dlcName, type KnownDlc } from "@/domain/dlc";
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

const storeSchema = z.object({
  response: z.object({
    store_items: z
      .array(
        z.object({
          appid: z.number().optional(),
          type: z.number().optional(),
          name: z.string().optional(),
          is_free: z.boolean().optional(),
          release: z.object({ is_coming_soon: z.boolean().optional() }).optional(),
          assets: z.object({ asset_url_format: z.string().optional(), library_capsule: z.string().optional(), header: z.string().optional() }).optional(),
        }),
      )
      .default([]),
  }),
});
type StoreItem = z.infer<typeof storeSchema>["response"]["store_items"][number];
/** What the store calls a program, like Wallpaper Engine or RPG Maker. */
const PROGRAM = 6;
const IDS_AT_ONCE = 100;

/** What the store says of these. It not answering is no reason to hold back the games. */
async function storeItems(appIds: number[], lang: Locale = "en"): Promise<Map<number, StoreItem>> {
  const parts = Array.from({ length: Math.ceil(appIds.length / IDS_AT_ONCE) }, (_, i) => appIds.slice(i * IDS_AT_ONCE, (i + 1) * IDS_AT_ONCE));
  const found = await Promise.all(
    parts.map((part) => {
      const input = { ids: part.map((appid) => ({ appid })), context: { language: STEAM_LANGUAGE[lang], country_code: "US" }, data_request: { include_assets: true, include_release: true } };
      return getJson("Steam", address("/IStoreBrowseService/GetItems/v1/", { input_json: JSON.stringify(input) }, false), storeSchema).catch(() => null);
    }),
  );
  return new Map(found.flatMap((f) => f?.response.store_items ?? []).flatMap((i) => (i.appid ? [[i.appid, i] as const] : [])));
}
function pictureOf(item: StoreItem | undefined, file: string | undefined): string | null {
  const format = item?.assets?.asset_url_format?.split("?")[0];
  return file && format ? `https://shared.akamai.steamstatic.com/store_item_assets/${format.replace("${FILENAME}", file)}` : null;
}
const wideOf = (item: StoreItem): string | null => pictureOf(item, item.assets?.header);
/** The upright picture, or the wide one of a game that never had it. */
const coverOf = (item: StoreItem | undefined): string | null => pictureOf(item, item?.assets?.library_capsule || item?.assets?.header);

const aboutSchema = z.object({ response: z.object({ store_items: z.array(z.object({ basic_info: z.object({ short_description: z.string().optional() }).optional() })).default([]) }) });
/** The few lines at the top of its store page, in that language when the store has them. */
export async function steamAbout(appId: string, lang: Locale): Promise<string> {
  const input = { ids: [{ appid: Number(appId) }], context: { language: STEAM_LANGUAGE[lang], country_code: "US" }, data_request: { include_basic_info: true } };
  const { response } = await getJson("Steam", address("/IStoreBrowseService/GetItems/v1/", { input_json: JSON.stringify(input) }, false), aboutSchema);
  return response.store_items[0]?.basic_info?.short_description?.trim() ?? "";
}

const dlcIdsSchema = z.record(z.string(), z.object({ data: z.object({ dlc: z.array(z.number()).default([]) }).optional() }));
/** What the store calls a DLC. Soundtracks have a number of their own. */
const DLC = 4;
const NOT_PLAYED = /\b(soundtrack|art ?book|supporter pack|bundle|wallpapers?)\b/i;
/** The paid ones that are out, in the order they came. */
export async function steamDlcs(appId: string, title: string, lang: Locale): Promise<KnownDlc[]> {
  const page = await getJson("Steam", `https://store.steampowered.com/api/appdetails?appids=${appId}&filters=basic&cc=US`, dlcIdsSchema);
  const items = await storeItems((page[appId]?.data?.dlc ?? []).slice(0, IDS_AT_ONCE), lang);
  return [...items.values()]
    .filter((i) => i.type === DLC && !i.is_free && !i.release?.is_coming_soon && i.name && !NOT_PLAYED.test(i.name))
    .sort((a, b) => a.appid! - b.appid!)
    .map((i) => ({ id: String(i.appid), title: dlcName(i.name!, title), coverUrl: wideOf(i) }));
}

export async function steamGames(steamId: string): Promise<SteamGame[]> {
  const url = address("/IPlayerService/GetOwnedGames/v1/", { steamid: steamId, include_appinfo: "true", include_played_free_games: "true" });
  const { response } = await getJson("Steam", url, ownedSchema);
  if (!response.games) throw new HttpError(403, "steam_private", "Steam");
  const store = await storeItems(response.games.map((g) => g.appid));
  return response.games.filter((g) => store.get(g.appid)?.type !== PROGRAM).map((g) => {
    const cover = coverOf(store.get(g.appid));
    return {
    appId: String(g.appid),
    name: g.name,
    playtimeMins: g.playtime_forever,
    deckMins: g.playtime_deck_forever,
    lastPlayed: g.rtime_last_played || null,
    ...(cover && { cover }),
    };
  });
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
