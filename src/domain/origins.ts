import type { ArchiveEntry } from "./archive";
import { BOOK_KINDS } from "./kinds";
import type { MediaKind } from "./types";

/** One part of a bar: a country, or null for the ones too small to have their own color. */
export interface OriginCount {
  origin: string | null;
  count: number;
  countries: string[];
}
export interface OriginRow {
  shelf: OriginShelf;
  kinds: MediaKind[];
  /** Always the same order, only the ones with something in them. */
  origins: OriginCount[];
  /** Finished titles nobody could place. */
  unknown: number;
}
/** Manga is left out: it would be one full bar of Japan. */
const SHELVES = {
  books: [...BOOK_KINDS],
  movies: ["movie", "anime_movie"],
  shows: ["tv", "anime_tv"],
  games: ["game"],
} satisfies Record<string, MediaKind[]>;
export type OriginShelf = keyof typeof SHELVES;

export interface Origins {
  rows: OriginRow[];
  /** Every country across the rows, most visited first. */
  countries: { country: string; count: number }[];
  /** The countries with a color of their own, the same in every bar. The first three are always yours, the US and Japan. */
  named: string[];
}
/** How many countries get a color besides the first three. */
const MORE = 3;
export function origins(finished: ArchiveEntry[], home: string): Origins {
  const all = new Map<string, number>();
  const shelves = (Object.keys(SHELVES) as OriginShelf[]).map((shelf) => {
    const kinds: MediaKind[] = SHELVES[shelf];
    const own = finished.filter((e) => kinds.includes(e.item.kind));
    const known = own.flatMap((e) => e.item.country ?? []);
    for (const country of known) all.set(country, (all.get(country) ?? 0) + 1);
    return { shelf, kinds, known, unknown: own.length - known.length };
  });
  const countries = [...all].map(([country, count]) => ({ country, count })).sort((a, b) => b.count - a.count || a.country.localeCompare(b.country));
  const first = [home, ...["US", "JP"].filter((c) => c !== home)];
  const named = [...first, ...countries.map((c) => c.country).filter((c) => !first.includes(c)).slice(0, MORE)];
  const rows = shelves.flatMap(({ known, ...row }): OriginRow[] => {
    if (!known.length) return [];
    const parts = [...named, null].map((origin) => {
      const from = known.filter((c) => (origin ? c === origin : !named.includes(c)));
      return { origin, count: from.length, countries: [...new Set(from)] };
    });
    return [{ ...row, origins: parts.filter((o) => o.count > 0) }];
  });
  return { rows, countries, named };
}
