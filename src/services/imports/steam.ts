import { z } from "zod";
import { toIso } from "@/domain/dates";
import { makeItem, makeRun } from "@/domain/factory";
import { settleCompletion } from "@/domain/mutations";
import { isGame } from "@/domain/kinds";
import { minsOn } from "@/domain/progress";
import { achievementSchema } from "@/domain/schema";
import type { IsoDate, Library, MediaItem } from "@/domain/types";
import { locale } from "@/i18n";
import { callApi } from "../http";
import { normalizeTitle } from "@/domain/text";

export const steamGameSchema = z.object({
  appId: z.string(),
  name: z.string(),
  playtimeMins: z.number().int().nonnegative(),
  /** How much of it was on a Steam Deck. */
  deckMins: z.number().int().nonnegative().default(0),
  lastPlayed: z.number().int().nullable(),
});
export type SteamGame = z.infer<typeof steamGameSchema>;
export const steamLibrarySchema = z.object({ games: z.array(steamGameSchema) });
export const steamAchievementsSchema = z.object({ achievements: z.array(achievementSchema) });
export type SteamAchievements = z.infer<typeof steamAchievementsSchema>["achievements"];

export const isSteamId = (value: string): boolean => /^\d{17}$/.test(value);

export const fetchSteamLibrary = async (steamId: string): Promise<SteamGame[]> =>
  (await callApi(`/api/steam?${new URLSearchParams({ steamId })}`, steamLibrarySchema)).games;
export const fetchSteamAchievements = async (steamId: string, appId: string): Promise<SteamAchievements> =>
  (await callApi(`/api/steam/achievements?${new URLSearchParams({ steamId, appId, lang: locale() })}`, steamAchievementsSchema)).achievements;

const onSteam = (i: MediaItem): boolean => i.kind === "game" && (i.platform === "Steam" || i.platform === "Steam Deck");

export function matchSteam(library: Library, games: SteamGame[]): { tracked: { item: MediaItem; game: SteamGame }[]; untracked: SteamGame[] } {
  const items = library.items.filter(onSteam);
  // Bought again somewhere else: still one game.
  const elsewhere = library.items.filter((i) => isGame(i) && !onSteam(i));
  const tracked = games.flatMap((game) => {
    const item = items.find((i) => i.externalId === game.appId) ?? items.find((i) => !i.externalId && normalizeTitle(i.title) === normalizeTitle(game.name)) ?? elsewhere.find((i) => normalizeTitle(i.title) === normalizeTitle(game.name));
    return item ? [{ item, game }] : [];
  });
  const known = new Set(tracked.map((t) => t.game.appId));
  return { tracked, untracked: games.filter((g) => !known.has(g.appId) && g.playtimeMins > 0).sort((a, b) => (b.lastPlayed ?? 0) - (a.lastPlayed ?? 0)) };
}

export const applySteam =
  (game: SteamGame, achievements: SteamAchievements, date: IsoDate) =>
  (item: MediaItem): MediaItem => {
    const main = item.platform === null || onSteam(item);
    const before = minsOn(item, "Steam") + minsOn(item, "Steam Deck");
    const extra = Math.max(0, game.playtimeMins - before);
    const steam = [
      { platform: "Steam Deck" as const, mins: game.deckMins },
      { platform: "Steam" as const, mins: before + extra - game.deckMins },
    ].filter((p) => p.mins > 0);
    const runs = item.runs.length || !extra ? item.runs : [makeRun({ startedAt: date })];
    return settleCompletion(date)({
      ...item,
      ...(main
        ? { source: "steam" as const, externalId: game.appId, platform: steamPlatform(game), deckMins: game.deckMins }
        : { alsoOn: [...item.alsoOn.filter((o) => o.platform !== "Steam" && o.platform !== "Steam Deck"), ...steam] }),
      status: item.status === "queued" && game.playtimeMins > 0 ? "active" : item.status,
      runs: runs.map((r, i) => (i === runs.length - 1 ? { ...r, timeMins: r.timeMins + extra } : r)),
      achievements: achievements.length ? achievements : item.achievements,
      achievementTotals: achievements.length ? null : item.achievementTotals,
    });
  };

/** Where most of the hours were. */
export const steamPlatform = (game: SteamGame): "Steam Deck" | "Steam" => (game.deckMins * 2 > game.playtimeMins ? "Steam Deck" : "Steam");

export const steamItem = (game: SteamGame): MediaItem =>
  makeItem({
    kind: "game",
    title: game.name,
    platform: steamPlatform(game),
    format: "Digital",
    source: "steam",
    externalId: game.appId,
    deckMins: game.deckMins,
    status: "active",
    coverUrl: `https://cdn.cloudflare.steamstatic.com/steam/apps/${game.appId}/library_600x900.jpg`,
    runs: [makeRun({ startedAt: game.lastPlayed ? toIso(new Date(game.lastPlayed * 1000)) : null, timeMins: game.playtimeMins })],
  });
