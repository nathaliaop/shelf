import { normalizeTitle } from "@/domain/text";
import { distance } from "./everywhere";
import type { SearchHit } from "./types";

/** As many as fit without scrolling through strangers. */
const MOST = 9;

/**
 * Catalogues answer with anything that shares a word, and keep entries nobody finished, with no cover.
 * First come the titles that have what you typed, or are by who you typed, and have a cover. The rest waits behind a button.
 */
export function shortlist(hits: SearchHit[], query: string): { best: SearchHit[]; rest: SearchHit[] } {
  const q = normalizeTitle(query);
  const meant = hits.filter((h) => distance(h, query) < 3 || normalizeTitle(h.creator).includes(q));
  const covered = meant.filter((h) => h.coverUrl);
  // The very title, even without a cover, when no other has one.
  const bare = covered.length ? meant.filter((h) => !h.coverUrl && distance(h, query) === 0 && !covered.some((c) => distance(c, query) === 0)) : meant;
  const chosen = meant.length ? new Set([...covered, ...bare]) : new Set(hits);
  // Books answer last, but the very title goes up all the same: only what is further from it moves down.
  const best = hits
    .filter((h) => chosen.has(h))
    .map((hit) => ({ hit, far: distance(hit, query) }))
    .sort((a, b) => a.far - b.far || Number(!a.hit.coverUrl) - Number(!b.hit.coverUrl))
    .map((x) => x.hit)
    .slice(0, MOST);
  return { best, rest: hits.filter((h) => !best.includes(h)) };
}

/** The same picture in the size of a small photo: a tenth of the wait. */
export const smallCover = (url: string): string =>
  url
    .replace(/^(https:\/\/covers\.openlibrary\.org\/.+)-L\.jpg$/, "$1-M.jpg")
    .replace(/^(https:\/\/image\.tmdb\.org\/t\/p\/)w342\//, "$1w185/")
    .replace(/^https:\/\/media\.rawg\.io\/media\/(games|screenshots)\//, "https://media.rawg.io/media/resize/420/-/$1/");

const PATIENCE = 1500;
/** Waits for the pictures, so that titles show up with their covers on. Not for long: a slow one comes in later. */
export function picturesReady(urls: string[]): Promise<void> {
  const loads = urls.map(
    (url) =>
      new Promise<void>((done) => {
        const picture = new Image();
        picture.referrerPolicy = "no-referrer";
        picture.onload = picture.onerror = () => done();
        picture.src = url;
      }),
  );
  return Promise.race([Promise.all(loads).then(() => undefined), new Promise<void>((done) => setTimeout(done, PATIENCE))]);
}
