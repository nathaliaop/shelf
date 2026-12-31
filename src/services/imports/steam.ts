import { z } from "zod";
import { toIso } from "@/domain/dates";
import { makeItem, makeRun } from "@/domain/factory";
import { gameRemovedAt, steamItemId } from "@/domain/graves";
import { doneBefore, finishedBack, finishRun, reopen, settleCompletion, stillPlaying } from "@/domain/mutations";
import { isGame } from "@/domain/kinds";
import { aimsFor100, currentRun, finishedByConsole, isComplete100, minsOn } from "@/domain/progress";
import { achievementSchema } from "@/domain/schema";
import type { IsoDate, Library, MediaItem } from "@/domain/types";
import { locale } from "@/i18n";
import { callApi } from "../http";
import { normalizeTitle } from "@/domain/text";
import { settle } from "./settle";

export const steamGameSchema = z.object({
  appId: z.string(),
  name: z.string(),
  playtimeMins: z.number().int().nonnegative(),
  /** How much of it was on a Steam Deck. */
  deckMins: z.number().int().nonnegative().default(0),
  lastPlayed: z.number().int().nullable(),
  /** Its picture as the store keeps it. Each game's has a different address. */
  cover: z.url().optional(),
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

export function matchSteam(library: Library, games: SteamGame[]): { tracked: { item: MediaItem; game: SteamGame }[]; untracked: SteamGame[]; unplayed: SteamGame[] } {
  const items = library.items.filter(onSteam);
  // Bought again somewhere else: still one game.
  const elsewhere = library.items.filter((i) => isGame(i) && !onSteam(i));
  const tracked = games.flatMap((game) => {
    const item = items.find((i) => i.externalId === game.appId) ?? items.find((i) => !i.externalId && normalizeTitle(i.title) === normalizeTitle(game.name)) ?? elsewhere.find((i) => normalizeTitle(i.title) === normalizeTitle(game.name));
    return item ? [{ item, game }] : [];
  });
  const known = new Set(tracked.map((t) => t.game.appId));
  const others = games.filter((g) => !known.has(g.appId));
  return {
    tracked,
    untracked: others.filter((g) => g.playtimeMins > 0).sort((a, b) => (b.lastPlayed ?? 0) - (a.lastPlayed ?? 0)),
    /** Bought and never opened: there to be picked, never brought by itself. */
    unplayed: others.filter((g) => !g.playtimeMins).sort((a, b) => a.name.localeCompare(b.name)),
  };
}

/** The day of the last achievement: when all of them are there, the day of the 100%. */
const lastUnlock = (achievements: SteamAchievements): IsoDate | null => achievements.reduce<IsoDate | null>((last, a) => (a.unlockedAt && (!last || a.unlockedAt > last) ? a.unlockedAt : last), null);

/** Where the picture of most games is, for when the store does not answer. */
const guessedCover = (appId: string): string => `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/library_600x900.jpg`;

/** One of Steam's own, which moves when the store changes it. Any other was chosen by you. */
const isSteamPicture = (url: string): boolean => /^https:\/\/[^/]+\.steamstatic\.com\//.test(url);

export const applySteam =
  (game: SteamGame, achievements: SteamAchievements, date: IsoDate) =>
  (known: MediaItem): MediaItem => {
    const played = Math.max(0, game.playtimeMins - minsOn(known, "Steam") - minsOn(known, "Steam Deck"));
    // Left alone long enough to count as done with, and now played again.
    const item = played && (finishedByConsole(known) || known.status === "dropped") ? { ...reopen(known), goal100: null } : known;
    const main = item.platform === null || onSteam(item);
    const before = minsOn(item, "Steam") + minsOn(item, "Steam Deck");
    const extra = played;
    const steam = [
      { platform: "Steam Deck" as const, mins: game.deckMins },
      { platform: "Steam" as const, mins: before + extra - game.deckMins },
    ].filter((p) => p.mins > 0);
    const runs = item.runs.length || !extra ? item.runs : [makeRun({ startedAt: date })];
    const synced = settleCompletion(lastUnlock(achievements) ?? date)({
      ...item,
      ...(main
        ? { source: "steam" as const, externalId: game.appId, platform: steamPlatform(game), deckMins: game.deckMins, ...(game.cover && (!item.coverUrl || isSteamPicture(item.coverUrl)) && { coverUrl: game.cover }) }
        : { alsoOn: [...item.alsoOn.filter((o) => o.platform !== "Steam" && o.platform !== "Steam Deck"), ...steam] }),
      status: item.status === "queued" && extra > 0 ? "active" : item.status,
      // Played again, so it is not paused any more.
      later: item.later && !extra,
      runs: runs.map((r, i) => (i === runs.length - 1 ? { ...r, timeMins: r.timeMins + extra } : r)),
      achievements: achievements.length ? achievements : item.achievements,
      achievementTotals: achievements.length ? null : item.achievementTotals,
    });
    // Some games last 40 minutes. With every achievement there, one was finished and not just tried.
    const last = currentRun(synced)?.lastAt;
    return synced.status === "dropped" && isComplete100(synced) && last ? finishedBack(last)(synced) : synced;
  };

/** Where most of the hours were. */
export const steamPlatform = (game: SteamGame): "Steam Deck" | "Steam" => (game.deckMins * 2 > game.playtimeMins ? "Steam Deck" : "Steam");

/** A game that is not on the shelf yet. Steam says when it was last played, never whether it was finished. */
export function steamItem(game: SteamGame, now: IsoDate): MediaItem {
  const lastPlayed = lastDay(game);
  const item = makeItem({
    id: steamItemId(game.appId),
    kind: "game",
    title: game.name,
    platform: steamPlatform(game),
    format: "Digital",
    source: "steam",
    externalId: game.appId,
    deckMins: game.deckMins,
    // Steam only forgets the day of games from many years ago.
    status: "dropped",
    coverUrl: game.cover ?? guessedCover(game.appId),
    runs: game.playtimeMins ? [makeRun({ startedAt: lastPlayed, lastAt: lastPlayed, timeMins: game.playtimeMins })] : [],
  });
  return lastPlayed ? settle(item, lastPlayed, now) : item;
}

/** What a game that comes from Steam is taken for, until you say otherwise. */
export const STEAM_STATES = ["active", "queued", "finished", "hunting", "dropped"] as const;
export type SteamState = (typeof STEAM_STATES)[number];
export function steamStateOf(item: MediaItem): SteamState {
  if (item.status !== "finished") return item.status;
  return aimsFor100(item) && !isComplete100(item) ? "hunting" : "finished";
}

const lastDay = (game: SteamGame): IsoDate | null => (game.lastPlayed ? toIso(new Date(game.lastPlayed * 1000)) : null);

/** Opened and closed again: that is not giving up on a game. */
const OPENED_MINS = 15;

/** A new game as it goes on the shelf: as guessed from its hours, its last day and its achievements, or as you said. */
export function bringSteam(game: SteamGame, achievements: SteamAchievements, now: IsoDate, said?: SteamState): MediaItem {
  const item = applySteam(game, achievements, now)(steamItem(game, now));
  // Nothing left to do in it: done, even if that was yesterday.
  const settled = item.status === "active" && isComplete100(item) ? finishRun(lastDay(game) ?? now)(item) : item;
  const guessed: MediaItem = settled.status === "dropped" && game.playtimeMins < OPENED_MINS ? { ...settled, status: "queued" } : settled;
  if (said === "hunting") {
    const finished = bringSteam(game, achievements, now, "finished");
    // You said it is finished, so the hours of the chase do not open it again.
    return { ...finished, goal100: true, runs: finished.runs.map((r) => ({ ...r, lastAt: null })) };
  }
  if (!said || said === guessed.status) return guessed;
  if (said === "active") return stillPlaying(guessed);
  if (said === "dropped" || said === "queued") return { ...reopen(guessed), status: said, goal100: null };
  const day = lastDay(game);
  if (day) return finishedBack(day)(guessed);
  const done = doneBefore(null, now)(guessed);
  return { ...done, runs: done.runs.map((r) => ({ ...r, timeMins: game.playtimeMins })) };
}

/** A game you did not bring last time, or took off the shelf, stays out unless you have played it since. One never played stays out only if you said so. */
export function wasLeftOut(game: SteamGame, { settings, tombstones }: Pick<Library, "settings" | "tombstones">): boolean {
  const left = [game.playtimeMins ? settings.lastSteamSync : null, gameRemovedAt(tombstones, game)].flatMap((at) => (at ? Date.parse(at) : []));
  return left.length > 0 && (game.lastPlayed ?? 0) * 1000 <= Math.max(...left);
}
