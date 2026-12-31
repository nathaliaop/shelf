import { categoryOf, CATEGORIES } from "@/domain/kinds";
import { normalizeTitle } from "@/domain/text";
import type { Category, MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { errorText } from "@/i18n/errors";
import { STANDALONE } from "../capabilities";
import { askSpelling } from "../wikipedia";
import { canSearch, searchTitles } from ".";
import type { SearchHit } from "./types";

/** How long the slower places are waited for before showing what is there. Most take a second. */
const PATIENCE = 4000;

export interface Found {
  hits: SearchHit[];
  /** What the places that did not answer said. */
  problems: string[];
  done: boolean;
  /** Where the answer has not come from yet. */
  waiting: Category[];
  /** What was looked for in the end, when what was typed had a slip in it. */
  meant?: string;
}

const names = (hit: SearchHit): string[] => [hit.title, hit.subtitle].map(normalizeTitle).filter(Boolean);

/** "Metaphor" is what people call "Metaphor: ReFantazio". */
const shortNames = (hit: SearchHit): string[] => [hit.title, hit.subtitle].map((name) => normalizeTitle(name.split(/[:：]/)[0]!)).filter(Boolean);

/** 0 is the very title, or all of it before the colon, then ones that start with it, then ones that have it, then the rest. */
export function distance(hit: SearchHit, query: string): number {
  const q = normalizeTitle(query);
  const all = names(hit);
  return [...all, ...shortNames(hit)].includes(q) ? 0 : all.some((n) => n.startsWith(q)) ? 1 : all.some((n) => n.includes(q)) ? 2 : 3;
}

/** Has what was typed in its name, or is by who was typed. */
export const isMeant = (hit: SearchHit, query: string): boolean => distance(hit, query) < 3 || normalizeTitle(hit.creator).includes(normalizeTitle(query));

/** Closest titles first. Among those, the ones everybody knows, then the first of each place and then the second, beginning with the kind you were looking at: ten shows of one name never hide the game. */
export function rank(lists: SearchHit[][], query: string, first: Category): SearchHit[] {
  return lists
    .flatMap((list) => list.map((hit, at) => ({ hit, at, far: distance(hit, query), other: categoryOf(hit) === first ? 0 : 1 })))
    .sort((a, b) => a.far - b.far || Number(b.hit.wellKnown ?? false) - Number(a.hit.wellKnown ?? false) || a.at - b.at || a.other - b.other)
    .map((x) => x.hit);
}

const isTwin = (a: SearchHit, b: SearchHit): boolean => a.year === b.year && names(a).some((n) => names(b).includes(n));

/**
 * TMDB lists anime too. AniList knows them better, so its one stays.
 * People also add games to TMDB as if they were shows. Both stay, for it could be a real show, but the game comes first.
 */
export function withoutTwins(hits: SearchHit[]): SearchHit[] {
  const anime = hits.filter((h) => h.source === "anilist" && categoryOf(h) === "anime");
  const games = hits.filter((h) => h.source === "rawg" && h.wellKnown);
  const kept = hits.filter((h) => h.source !== "tmdb" || !anime.some((a) => isTwin(a, h)));
  const gameOf = (h: SearchHit): SearchHit | undefined => (h.source === "tmdb" && h.kind === "tv" ? games.find((g) => isTwin(g, h)) : undefined);
  return kept.flatMap((h) => (gameOf(h) ? [] : games.includes(h) ? [h, ...kept.filter((show) => gameOf(show) === h)] : [h]));
}

/** Whether a title is of the kind asked for. An anime film is kept with the anime, and is a film all the same. */
export const isOf = (item: Pick<MediaItem, "kind">, only: Category | null): boolean => !only || categoryOf(item) === only || (only === "movies" && item.kind === "anime_movie");

/** Asks every catalogue at once, or only one. What comes late goes at the end, so nothing moves under your finger. */
export async function searchEverywhere(query: string, first: Category, signal: AbortSignal, onFound: (found: Found) => void, only: Category | null = null): Promise<void> {
  let shown: SearchHit[] = [];
  let waiting: SearchHit[][] = [];
  const problems = new Set<string>();
  const asked = CATEGORIES.filter((c) => canSearch(c) && (!only || c === only || (only === "movies" && c === "anime")));
  const silent = new Set(asked);
  let patient = true;
  const tell = (done: boolean): void => {
    if (signal.aborted) return;
    shown = withoutTwins([...shown, ...rank(waiting, query, first)]);
    waiting = [];
    onFound({ hits: shown, problems: [...problems], done, waiting: [...silent] });
  };
  const timer = setTimeout(() => {
    patient = false;
    if (waiting.some((list) => list.length)) tell(false);
  }, PATIENCE);
  await Promise.all(
    asked.map((category) =>
      searchTitles(query, category, signal)
        .then((hits) => void waiting.push(hits))
        .catch((e: unknown) => void problems.add(errorText(e, t().errors.search)))
        .then(() => {
          silent.delete(category);
          if (!patient && waiting.some((list) => list.length)) tell(false);
        }),
    ),
  );
  clearTimeout(timer);
  const all = [...shown, ...waiting.flat()];
  const meant = STANDALONE || problems.size === asked.length || all.some((hit) => isMeant(hit, query)) ? null : await askSpelling(query);
  if (!meant || signal.aborted) return tell(true);
  const again = await Promise.all(asked.map((category) => searchTitles(meant, category, signal).catch(() => [])));
  const right = withoutTwins(rank(again, meant, first));
  if (!right.some((hit) => isMeant(hit, meant))) return tell(true);
  if (!signal.aborted) onFound({ hits: right, problems: [...problems], done: true, waiting: [], meant });
}
