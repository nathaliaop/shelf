import { addDays } from "@/domain/dates";
import { finishRun } from "@/domain/mutations";
import { isComplete100, totalMins } from "@/domain/progress";
import type { IsoDate, MediaItem } from "@/domain/types";

/** A game not touched for longer than this is not one you are playing. */
const RECENT_DAYS = 60;
/** An old game with less than this was only tried. */
export const TRIED_MINS = 120;

export const isRecent = (day: IsoDate, now: IsoDate): boolean => day >= addDays(now, -RECENT_DAYS);

/** A console or Steam cannot say whether a game was finished. One left alone for a while counts as finished on its last day, or as put down if it was barely played, until you say otherwise. */
export const settle = (item: MediaItem, lastPlayed: IsoDate | null, now: IsoDate): MediaItem => {
  if (lastPlayed === null || isRecent(lastPlayed, now)) return { ...item, status: "active", runs: item.runs.map((r, i) => (i === item.runs.length - 1 ? { ...r, finishedAt: null } : r)) };
  if (totalMins(item) < TRIED_MINS) return { ...item, status: "dropped" };
  // Old games stay off the 100% page: they are done with, not in progress.
  const done = finishRun(lastPlayed)(item);
  return { ...done, goal100: isComplete100(item) ? item.goal100 : false, runs: done.runs.map((r, i) => (i === done.runs.length - 1 ? { ...r, lastAt: lastPlayed } : r)) };
};
