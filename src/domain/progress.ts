import { isBook, isCourse, isGame, isMovie, isSeries, KINDS, type Unit } from "./kinds";
import { paceOf } from "./pace";
import type { Copy, Episode, Format, IsoDate, MediaItem, Platform, Run } from "./types";

export const currentRun = (item: MediaItem): Run | null => item.runs.at(-1) ?? null;
export const openRun = (item: MediaItem): Run | null => {
  const run = currentRun(item);
  return run && !run.finishedAt ? run : null;
};
export const lastFinished = (item: MediaItem): IsoDate | null =>
  item.runs.reduce<IsoDate | null>((latest, r) => (r.finishedAt && (!latest || r.finishedAt > latest) ? r.finishedAt : latest), null);
export const totalMins = (item: MediaItem): number => item.runs.reduce((sum, r) => sum + r.timeMins, 0);

/** Stand-in air date for episodes that are announced but not scheduled. */
export const UNDATED: IsoDate = "2999-12-31";
export const hasAired = (e: Episode, now: IsoDate): boolean => !e.airDate || e.airDate <= now;

/** A movie you want to see that is not out yet. */
export const isComing = (item: MediaItem, now: IsoDate): boolean => isMovie(item) && !lastFinished(item) && item.releaseDate !== null && item.releaseDate > now;

export const watchedIds = (item: MediaItem): Set<string> => new Set(currentRun(item)?.watched.map((w) => w.episodeId));

export function nextEpisode(item: MediaItem): Episode | null {
  const seen = watchedIds(item);
  return item.episodes.find((e) => !seen.has(e.id)) ?? null;
}

/** Every episode anybody knows of is seen: there is nothing to put on tonight, nor a date to wait for. */
export const isCaughtUp = (item: MediaItem): boolean => item.episodes.length > 0 && !nextEpisode(item);

/** Aired, unwatched episodes. */
export function readyEpisodes(item: MediaItem, now: IsoDate): Episode[] {
  const seen = watchedIds(item);
  return item.episodes.filter((e) => !seen.has(e.id) && hasAired(e, now));
}

/** A show you follow with nothing out to watch, only episodes still to air. */
export const isWaiting = (item: MediaItem, now: IsoDate): boolean => item.status === "active" && !item.later && nextEpisode(item) !== null && !readyEpisodes(item, now).length;

/** The day a movie, or the next episode of a show, comes out. */
export const outDate = (item: MediaItem): IsoDate => (isMovie(item) ? item.releaseDate : nextEpisode(item)?.airDate) ?? UNDATED;

export const seasonsOf = (item: MediaItem): number[] => [...new Set(item.episodes.map((e) => e.season))].sort((a, b) => a - b);

/** The season being watched: the one holding the next episode, or the last one. */
export const currentSeason = (item: MediaItem): number | null => nextEpisode(item)?.season ?? seasonsOf(item).at(-1) ?? null;

export const episodeCode = (e: Pick<Episode, "season" | "number">): string =>
  `S${e.season} E${String(e.number).padStart(2, "0")}`;

export function achievementCount(item: MediaItem): { unlocked: number; total: number } | null {
  if (item.achievementTotals) return item.achievementTotals;
  if (!item.achievements.length) return null;
  return { unlocked: item.achievements.filter((a) => a.unlocked).length, total: item.achievements.length };
}

export interface Progress {
  done: number;
  total: number | null;
  /** 0-100, or null when the total is unknown. */
  percent: number | null;
  unit: Unit;
}

/** Never round up to 100: the last page still matters. */
const percentOf = (done: number, total: number): number =>
  done >= total ? 100 : Math.min(99, Math.round((done / total) * 100));

function measured(done: number, total: number | null, unit: Unit): Progress {
  const known = total && total > 0 ? total : null;
  return {
    done,
    total: known,
    percent: known ? percentOf(done, known) : null,
    unit,
  };
}

/** Completion of a game: achievements first, then the hand-made checklist. */
export function completion(item: MediaItem): Progress | null {
  const ach = achievementCount(item);
  const goals = item.checklist.length;
  const total = (ach?.total ?? 0) + goals;
  if (!total) return null;
  return measured((ach?.unlocked ?? 0) + item.checklist.filter((c) => c.done).length, total, goals ? "goals" : "achievements");
}

export const isComplete100 = (item: MediaItem): boolean =>
  isGame(item) && (item.completedAt !== null || completion(item)?.percent === 100);

/** Every copy you have, the one you are reading first. */
export const copiesOf = (item: MediaItem): Copy[] => (item.format ? [{ format: item.format, edition: item.edition }, ...item.alsoIn] : item.alsoIn);
export const formatsOf = (item: MediaItem): Format[] => [...new Set(copiesOf(item).map((c) => c.format))];
export const isIn = (item: MediaItem, format: Format): boolean => formatsOf(item).includes(format);

/** What a book's place is counted in: Kindle says a percentage, an audiobook says a time. */
export const placeUnit = (item: MediaItem): "pages" | "percent" | "minutes" =>
  isBook(item) && item.format === "Ebook" ? "percent" : isBook(item) && item.format === "Audiobook" ? "minutes" : "pages";

function ebookProgress(item: MediaItem): Progress {
  const run = currentRun(item);
  const pages = measured(run?.progress ?? 0, item.totalUnits, "pages");
  const percent = run?.finishedAt ? 100 : (run?.percent ?? pages.percent);
  // Pages logged with no total have no percentage to show.
  return percent === null && pages.done > 0 ? pages : { done: percent ?? 0, total: 100, percent: percent ?? 0, unit: "percent" };
}

export const onSteam = (item: MediaItem): boolean => isGame(item) && (item.platform === "Steam" || item.platform === "Steam Deck");

/** One answer from Valve's test and the players' reports. Players often get running what Valve gave up on. */
export function deckVerdict({ deck }: MediaItem): "well" | "tweaks" | "no" | null {
  if (!deck) return null;
  const players = !deck.players ? null : deck.players === "native" || deck.players === "platinum" ? "well" : deck.players === "gold" || deck.players === "silver" ? "tweaks" : "no";
  if (deck.valve === "verified") return "well";
  if (deck.valve === "playable") return "tweaks";
  if (deck.valve === "unsupported") return deck.players && players !== "no" && deck.players !== "silver" ? "tweaks" : "no";
  return players;
}

/** The time a game has on each platform. A Steam game splits its own between the Deck and a computer. */
export function playTimes(item: MediaItem): { platform: Platform; mins: number }[] {
  if (!item.platform) return [];
  const own = Math.max(0, totalMins(item) - item.alsoOn.reduce((sum, o) => sum + o.mins, 0));
  const onBoth = onSteam(item) && item.deckMins > 0 && item.deckMins < own;
  const main: { platform: Platform; mins: number }[] = onBoth
    ? [
        { platform: "Steam Deck", mins: item.deckMins },
        { platform: "Steam", mins: own - item.deckMins },
      ]
    : [{ platform: item.platform, mins: own }];
  return [...main, ...item.alsoOn];
}
export const minsOn = (item: MediaItem, platform: Platform): number => playTimes(item).reduce((sum, p) => sum + (p.platform === platform ? p.mins : 0), 0);
/** The same as parts of a whole. */
export function playedOn(item: MediaItem): { platform: Platform; share: number }[] {
  const times = playTimes(item);
  const total = times.reduce((sum, p) => sum + p.mins, 0);
  return times.map(({ platform, mins }, i) => ({ platform, share: total ? mins / total : i ? 0 : 1 }));
}
export const isOn = (item: MediaItem, platform: Platform): boolean => playTimes(item).some((p) => p.platform === platform);

/** Steam and the Switch 1 app bring these hours in, so there is nothing to type. */
export const sendsHours = (platform: Platform): boolean => platform === "Steam" || platform === "Steam Deck" || platform === "Switch 1";
export const bringsHours = (item: MediaItem): boolean => item.platform !== null && sendsHours(item.platform);
/** Finished on the console's last day, because nobody said otherwise. */
export const finishedByConsole = (item: MediaItem): boolean => {
  const run = currentRun(item);
  return item.status === "finished" && Boolean(run?.finishedAt) && run?.finishedAt === run?.lastAt;
};
/** Still ahead of you, so it can be kept on top. */
export const canPin = (item: MediaItem): boolean => (item.status === "active" && !item.later) || item.status === "queued";
/** On top of the ones like it. Finishing or putting down takes it off. */
export const isPinned = (item: MediaItem): boolean => item.pinned && canPin(item);
/** Only the games you put on the 100% page yourself, playing or finished. */
export const aimsFor100 = (item: MediaItem): boolean => isGame(item) && item.goal100 === true;

/** How far the current run has got. Null when there is nothing to measure (movies). */
export function progressOf(item: MediaItem): Progress | null {
  if (isGame(item)) return completion(item);
  if (isMovie(item)) return null;
  if (isSeries(item)) {
    const season = currentSeason(item);
    if (season === null) return null;
    const seen = watchedIds(item);
    const episodes = item.episodes.filter((e) => e.season === season);
    return measured(episodes.filter((e) => seen.has(e.id)).length, episodes.length, "episodes");
  }
  const place = placeUnit(item);
  if (place === "percent") return ebookProgress(item);
  if (place === "minutes") return measured(currentRun(item)?.timeMins ?? 0, item.audioMins, "minutes");
  return measured(currentRun(item)?.progress ?? 0, item.totalUnits, KINDS[item.kind].unit?.name ?? "pages");
}

export const nextLesson = (item: MediaItem): { number: number; title: string } | null => {
  if (!isCourse(item)) return null;
  const number = (currentRun(item)?.progress ?? 0) + 1;
  if (item.totalUnits && number > item.totalUnits) return null;
  return { number, title: item.lessonTitles[String(number)] ?? "" };
};

/** Minutes for `units` more of this item, at the pace of this one, or at your usual one before there is. */
export function estimateMins(item: MediaItem, units: number): number {
  const fallback = item.minsPerUnit ?? paceOf(item.kind);
  const run = currentRun(item);
  const pace = !item.minsPerUnit && run && run.progress > 0 && run.timeMins > 0 ? run.timeMins / run.progress : fallback;
  return Math.max(0, Math.round(units * pace));
}
