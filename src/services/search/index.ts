import { searchCatalog } from "@/data/catalog";
import { artFor, makeItem } from "@/domain/factory";
import { categoryOf } from "@/domain/kinds";
import { reopen } from "@/domain/mutations";
import { normalizeTitle } from "@/domain/text";
import type { Category, Episode, MediaItem } from "@/domain/types";
import { locale } from "@/i18n";
import { STANDALONE } from "../capabilities";
import { callApi } from "../http";
import { detailsSchema, searchResponseSchema, type Details, type SearchHit } from "./types";

/** Courses have no catalogue anywhere, so they are always typed in. The demo makes some up. */
export const canSearch = (category: Category): boolean => STANDALONE || category !== "courses";

export async function searchTitles(query: string, category: Category, signal?: AbortSignal): Promise<SearchHit[]> {
  if (STANDALONE || !canSearch(category)) return searchCatalog(query, category);
  const params = new URLSearchParams({ q: query, category, lang: locale() });
  return (await callApi(`/api/search?${params}`, searchResponseSchema, { signal })).hits;
}

/** `country` is yours: movies come out on different days. */
export async function fetchDetails(item: Pick<MediaItem, "source" | "externalId" | "kind">, country = ""): Promise<Details | null> {
  if (STANDALONE || !item.externalId || !["tmdb", "anilist", "openlibrary"].includes(item.source)) return null;
  const params = new URLSearchParams({ source: item.source, id: item.externalId, kind: item.kind, lang: locale(), country });
  return callApi(`/api/details?${params}`, detailsSchema);
}

export const hitToItem = ({ wellKnown: _wellKnown, ...hit }: SearchHit): MediaItem =>
  makeItem({
    ...hit,
    totalUnits: hit.totalUnits ?? null,
    totalVolumes: hit.totalVolumes ?? null,
    minsPerUnit: hit.minsPerUnit ?? null,
    provider: hit.provider ?? "",
    country: hit.country ?? null,
    art: artFor(hit.title),
  });

/** The same entry of the same catalogue, or one you typed in or brought from elsewhere with that name and no other year. */
export function isSameTitle(mine: MediaItem, hit: MediaItem): boolean {
  if (categoryOf(mine) !== categoryOf(hit)) return false;
  if (mine.externalId && hit.externalId && mine.source === hit.source) return mine.externalId === hit.externalId;
  const names = [hit.title, hit.subtitle].map(normalizeTitle).filter(Boolean);
  return (!mine.year || !hit.year || mine.year === hit.year) && [mine.title, mine.subtitle].some((n) => names.includes(normalizeTitle(n)));
}

/** Fresh episode data wins; episodes only you know about stay. */
export function mergeEpisodes(old: Episode[], fresh: Episode[]): Episode[] {
  const byId = new Map(old.map((e) => [e.id, e]));
  for (const e of fresh) byId.set(e.id, { ...e, mins: e.mins || (byId.get(e.id)?.mins ?? 0) });
  return [...byId.values()].sort((a, b) => a.season - b.season || a.number - b.number);
}

export const applyDetails =
  (details: Details) =>
  (item: MediaItem): MediaItem => {
    const isNew = details.episodes.some((e) => !item.episodes.some((o) => o.id === e.id));
    return {
      // A finished show with new episodes goes back to Up Next, and carries on from the episodes already ticked.
      ...(item.status === "finished" && isNew ? { ...reopen(item), status: "active" as const } : item),
      creator: details.creator || item.creator,
      country: item.country ?? details.country ?? null,
      minsPerUnit: details.minsPerUnit ?? item.minsPerUnit,
      releaseDate: details.releaseDate ?? item.releaseDate,
      episodes: details.episodes.length ? mergeEpisodes(item.episodes, details.episodes) : item.episodes,
    };
  };
