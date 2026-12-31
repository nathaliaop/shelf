import { monthOf, yearOf } from "./dates";
import { categoryOf } from "./kinds";
import { isComplete100, isIn, isOn } from "./progress";
import type { Category, IsoDate, Library, MediaItem, MediaKind, Platform, Run } from "./types";

export interface ArchiveEntry {
  item: MediaItem;
  run: Run;
  date: IsoDate;
}

export interface ArchiveFilter {
  category: Category | "all";
  favorites: boolean;
  /** Extra narrowing that Stats adds when you tap a number. */
  kinds?: MediaKind[];
  /** 0-based month (0 = January) when tapped from the monthly chart. */
  month?: number;
  location?: "theater" | "home";
  format?: MediaItem["format"];
  platform?: Platform;
  person?: string;
  /** An empty list is the ones with no country on record. */
  countries?: string[];
  /** Games that got to 100% that year, on the day they did. */
  perfect?: boolean;
}

export function finishedIn(library: Library, year: number): ArchiveEntry[] {
  return library.items
    .flatMap((item) => item.runs.flatMap((run) => (run.finishedAt && yearOf(run.finishedAt) === year ? [{ item, run, date: run.finishedAt }] : [])))
    .sort((a, b) => b.date.localeCompare(a.date) || a.item.title.localeCompare(b.item.title));
}

export const perfectIn = (library: Library, year: number): ArchiveEntry[] =>
  library.items
    .flatMap((item) => {
      const run = item.runs.at(-1);
      return run && item.completedAt && yearOf(item.completedAt) === year && isComplete100(item) ? [{ item, run, date: item.completedAt.slice(0, 10) }] : [];
    })
    .sort((a, b) => b.date.localeCompare(a.date) || a.item.title.localeCompare(b.item.title));

export const matches =
  (f: ArchiveFilter) =>
  ({ item, run, date }: ArchiveEntry): boolean =>
    (f.category === "all" || categoryOf(item) === f.category) &&
    (!f.kinds || f.kinds.includes(item.kind)) &&
    (f.month === undefined || monthOf(date) === f.month) &&
    (!f.favorites || item.favorite) &&
    (!f.location || run.location === f.location) &&
    (!f.format || isIn(item, f.format)) &&
    (!f.platform || isOn(item, f.platform)) &&
    (!f.countries || (item.country ? f.countries.includes(item.country) : f.countries.length === 0)) &&
    (!f.person || run.watchedWith.includes(f.person));

export function byMonth(entries: ArchiveEntry[]): { month: string; entries: ArchiveEntry[] }[] {
  const groups = new Map<string, ArchiveEntry[]>();
  for (const entry of entries) {
    const month = entry.date.slice(0, 7);
    groups.set(month, [...(groups.get(month) ?? []), entry]);
  }
  return [...groups].map(([month, list]) => ({ month, entries: list }));
}

/** Newest first: every year up to this one with a run, plus this one. */
export function knownYears(library: Library, now: IsoDate): number[] {
  const current = yearOf(now);
  const years = new Set([current]);
  for (const i of library.items) for (const r of i.runs) for (const d of [r.startedAt, r.finishedAt]) if (d && yearOf(d) <= current) years.add(yearOf(d));
  return [...years].sort((a, b) => b - a);
}
/** The years there is something to plan in: this one, the next, and any with a plan already. */
export const planYears = (library: Library, now: IsoDate): number[] => [...new Set([yearOf(now), yearOf(now) + 1, ...library.plan.map((p) => p.year)])].sort((a, b) => b - a);
