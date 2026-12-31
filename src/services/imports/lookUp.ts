import { normalizeTitle } from "@/domain/text";
import { locale } from "@/i18n";
import { STANDALONE } from "../capabilities";
import { callApi } from "../http";
import { editionCovers } from "../editionCovers";
import { fetchDetails, searchTitles } from "../search";
import { searchResponseSchema, type SearchHit } from "../search/types";
import { authorOf, bestBook, bookQueries, isBy, likeness } from "./bookMatch";
import type { Found } from "./bringIn";
import type { Past } from "./history";

const AT_ONCE = 4;

/** The search only shows one edition of a book. Another may have the cover. */
async function withCover(hit: SearchHit): Promise<SearchHit> {
  const [cover] = await editionCovers(hit).catch(() => []);
  return cover ? { ...hit, coverUrl: cover.url } : hit;
}

/**
 * The search knows some translations only by the original name: "Os anjos bons da nossa natureza" is an edition of
 * "The Better Angels of Our Nature". So the editions of the author's books are looked through, best known first.
 */
async function amongEditions(past: Past): Promise<SearchHit | undefined> {
  if (!past.creator) return undefined;
  const works = (await searchTitles(authorOf(past), "books")).filter((h) => isBy(past, h));
  for (const work of works) {
    const edition = (await editionCovers(work).catch(() => [])).find((e) => likeness(past, e.title));
    if (edition) return { ...work, title: edition.title, subtitle: work.subtitle || work.title, coverUrl: edition.url };
  }
  return undefined;
}

async function findHit(past: Past): Promise<SearchHit | undefined> {
  if (past.kind === "book") {
    const byIsbn = /^\d/.test(past.isbn) ? await searchTitles(`isbn:${past.isbn}`, "books") : [];
    if (byIsbn[0]) return byIsbn[0];
    let found: SearchHit | undefined;
    for (const query of bookQueries(past)) {
      const best = bestBook(past, await searchTitles(query, "books"));
      if (best?.coverUrl) return best;
      found ??= best;
    }
    return found ? withCover(found) : amongEditions(past);
  }
  const by = (["tmdb", "tvdb", "imdb"] as const).find((b) => past[b]);
  if (by) {
    const params = new URLSearchParams({ by, id: past[by], kind: past.kind, lang: locale() });
    const { hits } = await callApi(`/api/find?${params}`, searchResponseSchema);
    if (hits[0]) return hits[0];
  }
  // TV Time tells namesakes apart with a year or country after the name.
  const name = past.title.replace(/\s*\((\d{4}|[A-Z]{2})\)$/, "");
  const hits = await searchTitles(name.slice(0, 120), past.kind === "tv" ? "tv" : "movies");
  const alike = hits.filter((h) => [h.title, h.subtitle].some((n) => normalizeTitle(n) === normalizeTitle(name)));
  const year = past.year ?? (Number(/\((\d{4})\)$/.exec(past.title)?.[1]) || null);
  return alike.find((h) => year && h.year && Math.abs(h.year - year) <= 1) ?? (year && past.kind === "movie" ? undefined : alike[0]);
}

/** Looks every title up, a few at a time. One that fails comes in with what the file says. */
export async function lookUpAll(all: Past[], country: string, onStep: (done: number) => void): Promise<(Found | null)[]> {
  const found: (Found | null)[] = all.map(() => null);
  if (STANDALONE) return found;
  let next = 0;
  let done = 0;
  const work = async (): Promise<void> => {
    for (let i = next++; i < all.length; i = next++) {
      try {
        // Catalogues stumble now and then, so each title gets a second chance.
        const hit = await findHit(all[i]!).catch(() => findHit(all[i]!));
        if (hit) found[i] = { hit, details: await fetchDetails(hit, country).catch(() => null) };
      } catch {
        // Told at the end, all together.
      }
      onStep(++done);
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, work));
  return found;
}
