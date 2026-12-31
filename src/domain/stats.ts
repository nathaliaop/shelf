import { finishedIn, type ArchiveEntry } from "./archive";
import { yearOf } from "./dates";
import { isBook, isCourse, isGame, isManual, isMovie, isSeries, LEISURE_BOOKS, mediumOf } from "./kinds";
import { achievementCount, isComplete100, isOn, formatsOf, playedOn, playTimes, isPinned, totalMins as itemTotalMins } from "./progress";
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

export interface LifetimeStats {
  totalMins: number;
  totalFinished: number;
  countries: number;
  favorites: number;
  books: { finished: number; pages: number; highlights: number; mins: number };
  movies: { finished: number; mins: number };
  shows: { finished: number; episodes: number; mins: number };
  games: {
    finished: number;
    played: number;
    mins: number;
    platforms: { platform: Platform; mins: number; games: number }[];
  };
  groups: { group: TimeGroup; mins: number }[];
}

const isFinishedEver = (item: MediaItem): boolean => item.status === "finished" || item.runs.some((r) => Boolean(r.finishedAt));

function lifetimeMins(item: MediaItem): number {
  if (isMovie(item)) {
    if (!item.runs.length) return item.status === "finished" ? (item.minsPerUnit ?? 0) : 0;
    return item.runs.reduce((sum, r) => sum + (r.timeMins || (r.finishedAt ? (item.minsPerUnit ?? 0) : 0)), 0);
  }
  if (isSeries(item)) {
    const epMins = new Map(item.episodes.map((e) => [e.id, e.mins]));
    return item.runs.reduce((sum, r) => {
      if (r.timeMins > 0) return sum + r.timeMins;
      return sum + r.watched.reduce((s, w) => s + (epMins.get(w.episodeId) || item.minsPerUnit || 0), 0);
    }, 0);
  }
  return itemTotalMins(item);
}

/** All-time leisure totals across the whole shelf. Study stays out, just like in the yearly view. */
export function lifetimeStats(library: Library): LifetimeStats {
  const leisure = library.items.filter((i) => !isStudy(i));
  const finished = leisure.filter(isFinishedEver);
  const books = leisure.filter((i) => isBook(i) && !isManual(i));
  const finishedBooks = books.filter(isFinishedEver);
  const movies = leisure.filter(isMovie);
  const shows = leisure.filter(isSeries);
  const games = leisure.filter(isGame);
  const manga = leisure.filter((i) => i.kind === "manga");

  const bookMins = books.reduce((s, i) => s + lifetimeMins(i), 0);
  const movieMins = movies.reduce((s, i) => s + lifetimeMins(i), 0);
  const showMins = shows.reduce((s, i) => s + lifetimeMins(i), 0);
  const gameMins = games.reduce((s, i) => s + lifetimeMins(i), 0);
  const mangaMins = manga.reduce((s, i) => s + lifetimeMins(i), 0);

  const byPlatform = new Map<Platform, { mins: number; ids: Set<string> }>();
  for (const game of games) {
    for (const { platform, mins } of playTimes(game)) {
      if (mins <= 0) continue;
      const entry = byPlatform.get(platform) ?? { mins: 0, ids: new Set<string>() };
      entry.mins += mins;
      entry.ids.add(game.id);
      byPlatform.set(platform, entry);
    }
  }
  const platforms = [...byPlatform.entries()]
    .map(([platform, { mins, ids }]) => ({ platform, mins, games: ids.size }))
    .sort((a, b) => b.mins - a.mins);

  const groups: { group: TimeGroup; mins: number }[] = (
    [
      { group: "tv", mins: showMins },
      { group: "games", mins: gameMins },
      { group: "movies", mins: movieMins },
      { group: "books", mins: bookMins },
      { group: "manga", mins: mangaMins },
    ] as const
  )
    .filter((g) => g.mins > 0)
    .sort((a, b) => b.mins - a.mins);

  const countries = new Set(finished.map((i) => i.country).filter((c): c is string => Boolean(c))).size;

  return {
    totalMins: groups.reduce((s, g) => s + g.mins, 0),
    totalFinished: finished.length,
    countries,
    favorites: finished.filter((i) => i.favorite).length,
    books: {
      finished: finishedBooks.length,
      pages: finishedBooks.reduce((s, b) => s + (b.totalUnits ?? Math.max(...b.runs.map((r) => r.progress), 0)), 0),
      highlights: library.items.reduce((s, i) => s + i.highlights.length, 0),
      mins: bookMins,
    },
    movies: {
      finished: movies.filter(isFinishedEver).length,
      mins: movieMins,
    },
    shows: {
      finished: shows.filter(isFinishedEver).length,
      episodes: shows.reduce((s, i) => s + i.runs.reduce((rs, r) => rs + r.watched.length, 0), 0),
      mins: showMins,
    },
    games: {
      finished: games.filter(isFinishedEver).length,
      played: games.filter((g) => itemTotalMins(g) > 0 || isFinishedEver(g) || g.status === "active").length,
      mins: gameMins,
      platforms,
    },
    groups,
  };
}

