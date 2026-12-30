import type { ArchiveEntry } from "./archive";
import { BOOK_KINDS } from "./kinds";
import type { MediaKind } from "./types";

/** Ours, American, Japanese, or from anywhere else. */
export const ORIGINS = ["home", "us", "japan", "world"] as const;
export type Origin = (typeof ORIGINS)[number];
export interface OriginCount {
  origin: Origin;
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

export const originOf = (country: string, home: string): Origin => (country === home ? "home" : country === "US" ? "us" : country === "JP" ? "japan" : "world");

export interface Origins {
  rows: OriginRow[];
  /** Every country across the rows, most visited first. */
  countries: { country: string; count: number }[];
}
export function origins(finished: ArchiveEntry[], home: string): Origins {
  const all = new Map<string, number>();
  const rows = (Object.keys(SHELVES) as OriginShelf[]).flatMap((shelf): OriginRow[] => {
    const kinds: MediaKind[] = SHELVES[shelf];
    const own = finished.filter((e) => kinds.includes(e.item.kind));
    const known = own.flatMap((e) => e.item.country ?? []);
    for (const country of known) all.set(country, (all.get(country) ?? 0) + 1);
    if (!known.length) return [];
    const counts = ORIGINS.map((origin) => {
      const from = known.filter((country) => originOf(country, home) === origin);
      return { origin, count: from.length, countries: [...new Set(from)] };
    });
    return [{ shelf, kinds, origins: counts.filter((o) => o.count > 0), unknown: own.length - known.length }];
  });
  return { rows, countries: [...all].map(([country, count]) => ({ country, count })).sort((a, b) => b.count - a.count || a.country.localeCompare(b.country)) };
}
