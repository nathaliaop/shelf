import { yearOf } from "./dates";
import { isCaughtUp, isWaiting } from "./progress";
import type { IsoDate, MediaItem } from "./types";

export type GroupName = "now" | "paused" | "endless" | "watching" | "returning" | "pausedShows" | "watchlist" | "finishedShows" | "droppedShows" | "favorites" | "undated";
export interface Group {
  /** One of the names above, or a year. */
  name: GroupName | number;
  items: MediaItem[];
}

const some = (groups: Group[]): Group[] => groups.filter((g) => g.items.length > 0);

/** Still going, only not these days. */
export const isPaused = (item: MediaItem): boolean => item.status === "active" && item.later && !item.endless;
/** Ongoing games with no real ending. */
export const isEndless = (item: MediaItem): boolean => item.status === "active" && item.endless;

export const byPause = (items: MediaItem[]): Group[] =>
  some([
    { name: "now", items: items.filter((i) => !isPaused(i) && !isEndless(i)) },
    { name: "paused", items: items.filter(isPaused) },
    { name: "endless", items: items.filter(isEndless) },
  ]);

/** What can be watched tonight, then what comes back one day, then the rest. */
export function byShow(items: MediaItem[], now: IsoDate): Group[] {
  const rests = (i: MediaItem): boolean => isCaughtUp(i) || isWaiting(i, now);
  const active = items.filter((i) => i.status === "active" && !i.later);
  return some([
    { name: "watching", items: active.filter((i) => !rests(i)) },
    { name: "returning", items: active.filter(rests) },
    { name: "pausedShows", items: items.filter(isPaused) },
    { name: "watchlist", items: items.filter((i) => i.status === "queued") },
    { name: "finishedShows", items: items.filter((i) => i.status === "finished") },
    { name: "droppedShows", items: items.filter((i) => i.status === "dropped") },
  ]);
}

/** Favourites on top, then a year at a time from the latest. What has no date comes last. */
export function byYear(items: MediaItem[], dateOf: (item: MediaItem) => IsoDate | null): Group[] {
  const rest = items.filter((i) => !i.favorite);
  const yearFor = (item: MediaItem): number | null => {
    const date = dateOf(item);
    return date ? yearOf(date) : null;
  };
  const years = [...new Set(rest.flatMap((i) => yearFor(i) ?? []))].sort((a, b) => b - a);
  return some([
    { name: "favorites", items: items.filter((i) => i.favorite) },
    ...years.map((year) => ({ name: year, items: rest.filter((i) => yearFor(i) === year) })),
    { name: "undated", items: rest.filter((i) => yearFor(i) === null) },
  ]);
}
