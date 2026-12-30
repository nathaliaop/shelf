import { finishedIn, type ArchiveEntry } from "./archive";
import { yearOf } from "./dates";
import { isBook, isCourse, isGame, isManual, isMovie, isSeries, LEISURE_BOOKS, mediumOf } from "./kinds";
import { achievementCount, isComplete100, isOn, formatsOf, playedOn, isPinned } from "./progress";
import { emptyMonths, itemMonths, sumMins, type MonthMins } from "./time";
import type { BookFormat, IsoDate, Library, MediaItem, MediaKind, Medium, Platform } from "./types";

export type TimeGroup = "games" | "books" | "tv" | "manga" | "movies";
export type BookKind = Extract<MediaKind, `book_${string}`>;

export interface YearStats {
  totalMins: number;
  months: Record<Medium | "all", MonthMins>;
  groups: { group: TimeGroup; mins: number }[];
  books: {
    finished: number;
    pages: number;
    byKind: { kind: BookKind; finished: number; mins: number }[];
    byFormat: Record<BookFormat, number>;
  };
  manga: { chapters: number; volumes: number; finished: number; ongoing: number };
  movies: { watches: number; theater: number; home: number; people: { name: string; count: number }[] };
  episodes: { tv: number; anime: number };
  /** Study is counted apart: it never adds to the hours above. */
  courses: { finished: number; ongoing: number; mins: number };
  manuals: { finished: number; ongoing: number; mins: number };
  games: {
    mins: number;
    played: number;
    finished: number;
    platforms: { platform: Platform; mins: number; games: number }[];
    digital: number;
    physical: number;
    achievements: number;
    perfect: MediaItem[];
  };
  finished: ArchiveEntry[];
}

const isStudy = (item: MediaItem): boolean => isCourse(item) || isManual(item);

const groupOf = (item: MediaItem): TimeGroup => {
  if (isGame(item)) return "games";
  if (isMovie(item)) return "movies";
  if (isSeries(item)) return "tv";
  return item.kind === "manga" ? "manga" : "books";
};

const add = (a: MonthMins, b: MonthMins): MonthMins => a.map((m, i) => m + (b[i] ?? 0));
const tally = <K>(keys: K[]): Map<K, number> => keys.reduce((m, k) => m.set(k, (m.get(k) ?? 0) + 1), new Map<K, number>());

export function yearStats(library: Library, year: number, now: IsoDate): YearStats {
  const months = { all: emptyMonths(), read: emptyMonths(), watch: emptyMonths(), play: emptyMonths() };
  const spent = new Map<string, number>();
  for (const item of library.items) {
    const own = itemMonths(item, year, now);
    spent.set(item.id, sumMins(own));
    if (isStudy(item)) continue;
    const medium = mediumOf(item);
    months[medium] = add(months[medium], own);
    months.all = add(months.all, own);
  }
  const minsOf = (items: MediaItem[]): number => items.reduce((s, i) => s + (spent.get(i.id) ?? 0), 0);
  const leisure = library.items.filter((i) => !isStudy(i));
  const finished = finishedIn(library, year);
  const finishedBooks = finished.filter((e) => isBook(e.item) && !isManual(e.item));
  const viewings = finished.filter((e) => isMovie(e.item));
  const games = library.items.filter((i) => isGame(i) && (spent.get(i.id) ?? 0) > 0);
  const manga = library.items.filter((i) => i.kind === "manga");
  const inYear = (item: MediaItem): boolean => (spent.get(item.id) ?? 0) > 0;
  const study = (is: (item: MediaItem) => boolean): YearStats["courses"] => {
    const own = library.items.filter(is);
    return { finished: finished.filter((e) => is(e.item)).length, ongoing: own.filter((i) => i.status === "active").length, mins: minsOf(own) };
  };
  const episodesOf = (kind: MediaKind): number =>
    library.items
      .filter((i) => i.kind === kind)
      .flatMap((i) => i.runs.flatMap((r) => r.watched))
      .filter((w) => w.at && yearOf(w.at) === year).length;
  const finishedIds = new Set(finished.map((e) => e.item.id));
  const formats = tally(finishedBooks.flatMap((e) => formatsOf(e.item)));
  const people = tally(viewings.flatMap((e) => e.run.watchedWith));
  const platforms = [...new Set(games.flatMap((g) => playedOn(g).map((p) => p.platform)))];
  const groups: TimeGroup[] = ["games", "books", "tv", "manga", "movies"];

  return {
    totalMins: sumMins(months.all),
    months,
    groups: groups.map((group) => ({ group, mins: minsOf(leisure.filter((i) => groupOf(i) === group)) })).sort((a, b) => b.mins - a.mins),
    books: {
      finished: finishedBooks.length,
      pages: finishedBooks.reduce((s, e) => s + (e.item.totalUnits ?? e.run.progress), 0),
      byKind: LEISURE_BOOKS.map((kind) => ({
        kind,
        finished: finishedBooks.filter((e) => e.item.kind === kind).length,
        mins: minsOf(library.items.filter((i) => i.kind === kind)),
      })),
      byFormat: { Physical: formats.get("Physical") ?? 0, Ebook: formats.get("Ebook") ?? 0, Audiobook: formats.get("Audiobook") ?? 0 },
    },
    manga: {
      chapters: manga.filter(inYear).reduce((s, i) => s + (i.runs.at(-1)?.progress ?? 0), 0),
      volumes: manga.filter(inYear).reduce((s, i) => s + (finishedIds.has(i.id) ? (i.totalVolumes ?? i.currentVolume ?? 0) : (i.currentVolume ?? 0)), 0),
      finished: finished.filter((e) => e.item.kind === "manga").length,
      ongoing: manga.filter((i) => i.status === "active").length,
    },
    movies: {
      watches: viewings.length,
      theater: viewings.filter((e) => e.run.location === "theater").length,
      home: viewings.filter((e) => e.run.location === "home").length,
      people: [...people].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    },
    episodes: { tv: episodesOf("tv"), anime: episodesOf("anime_tv") },
    courses: study(isCourse),
    manuals: study(isManual),
    games: {
      mins: minsOf(games),
      played: games.length,
      finished: finished.filter((e) => isGame(e.item)).length,
      platforms: platforms
        .map((platform) => {
          const own = games.filter((g) => isOn(g, platform));
          return { platform, mins: Math.round(own.reduce((sum, g) => sum + minsOf([g]) * (playedOn(g).find((p) => p.platform === platform)?.share ?? 0), 0)), games: own.length };
        })
        .sort((a, b) => b.mins - a.mins),
      digital: games.filter((g) => g.format === "Digital").length,
      physical: games.filter((g) => g.format === "Physical").length,
      achievements: games.reduce((s, g) => s + (achievementCount(g)?.unlocked ?? 0), 0),
      perfect: library.items.filter((i) => isComplete100(i) && i.completedAt !== null && yearOf(i.completedAt) === year),
    },
    finished,
  };
}

/** Titles to suggest first: pinned ones, favourites, then whatever moved last. */
export const byWarmth = (a: MediaItem, b: MediaItem): number =>
  Number(isPinned(b)) - Number(isPinned(a)) || Number(b.favorite) - Number(a.favorite) || b.updatedAt.localeCompare(a.updatedAt) || a.title.localeCompare(b.title);
