import { addDays } from "@/domain/dates";
import { makeItem, makeRun } from "@/domain/factory";
import { hasNotes, takeNoted } from "@/domain/highlights";
import { isBook, isManga, isMovie, isSeries } from "@/domain/kinds";
import { currentRun, hasAired, watchedIds } from "@/domain/progress";
import { sameBook } from "@/domain/reader";
import { normalizeTitle } from "@/domain/text";
import type { Episode, IsoDate, MediaItem, Run } from "@/domain/types";
import { mergeEpisodes } from "../search";
import type { Details, SearchHit } from "../search/types";
import type { Past } from "./history";
import { fitNumbers } from "./numbering";

/** What the catalogues know about a title. */
export interface Found {
  hit: SearchHit;
  details: Details | null;
}

/** A show not watched for longer than this, with episodes left, was put down. */
const RECENT_DAYS = 180;

const sameSort = (item: MediaItem, kind: Past["kind"]): boolean => (kind === "tv" ? isSeries(item) : kind === "movie" ? isMovie(item) : isBook(item) || isManga(item));

/** The title already on the shelf, by its number or by its name. */
export const findOwn = (past: Past, found: Found | null, items: MediaItem[]): MediaItem | null => {
  if (past.highlights.length) {
    const books = items.filter((i) => sameSort(i, "book"));
    const named = books.find((i) => normalizeTitle(i.title) === normalizeTitle(past.title));
    // Each note is a book of its own, even next to a translation of it.
    return named ?? books.find((i) => !hasNotes(i) && sameBook(i, past)) ?? null;
  }
  const names = [past.title, found?.hit.title, found?.hit.subtitle].map((n) => normalizeTitle(n ?? "")).filter(Boolean);
  const alike = items.filter((i) => sameSort(i, past.kind));
  return (
    alike.find((i) => found && i.externalId === found.hit.externalId && i.source === found.hit.source) ??
    alike.find((i) => !(past.kind !== "book" && found && i.externalId && i.source === found.hit.source) && [i.title, i.subtitle].some((n) => names.includes(normalizeTitle(n))) && (past.kind === "tv" || !past.year || !i.year || Math.abs(past.year - i.year) <= 1)) ??
    null
  );
};

/** What the shelf already has from the catalogues for this title, so a file dropped again only looks up what is missing. */
export function alreadyHere(past: Past, items: MediaItem[]): Found | null {
  if (past.highlights.length) return null;
  const own = items.find((i) => {
    if (!i.externalId || !sameSort(i, past.kind)) return false;
    // Shows and movies have namesakes, so only the number will do.
    return past.kind === "book" ? Boolean(i.coverUrl) && normalizeTitle(i.title) === normalizeTitle(past.title) : i.source === "tmdb" && i.externalId === past.tmdb;
  });
  if (!own) return null;
  const seen = watchedIds(own);
  // New episodes need the list as it is today.
  if (!fitNumbers(past.episodes, own.episodes).every((e) => seen.has(idOf(e)))) return null;
  return { hit: { source: own.source, externalId: own.externalId, kind: own.kind, title: own.title, subtitle: own.subtitle, creator: own.creator, year: own.year, coverUrl: own.coverUrl }, details: null };
}

function describe(item: MediaItem, { hit, details }: Found, kind: MediaItem["kind"]): MediaItem {
  if (item.externalId) return item;
  return {
    ...item,
    kind,
    source: hit.source,
    externalId: hit.externalId,
    coverUrl: item.coverUrl ?? hit.coverUrl,
    subtitle: item.subtitle || (normalizeTitle(hit.title) === normalizeTitle(item.title) ? hit.subtitle : hit.title),
    creator: item.creator || hit.creator || details?.creator || "",
    year: item.year ?? hit.year,
    country: item.country ?? details?.country ?? hit.country ?? null,
    // The length of your own copy is worth more than the usual one.
    totalUnits: item.totalUnits ?? hit.totalUnits ?? null,
    minsPerUnit: item.minsPerUnit ?? details?.minsPerUnit ?? hit.minsPerUnit ?? null,
    releaseDate: item.releaseDate ?? details?.releaseDate ?? null,
    episodes: details ? mergeEpisodes(item.episodes, details.episodes) : item.episodes,
  };
}

const idOf = (e: { season: number; number: number }): string => `s${e.season}e${e.number}`;
const minsOf = (item: MediaItem, run: Pick<Run, "watched">): number => run.watched.reduce((sum, w) => sum + (item.episodes.find((e) => e.id === w.episodeId)?.mins ?? 0), 0);

/** Every episode is ticked already: the file can still say when, where nobody did. */
function withDays(item: MediaItem, past: Past): MediaItem {
  const run = currentRun(item);
  const days = new Map(past.episodes.map((e) => [idOf(e), e.days[0]]));
  if (!run?.watched.some((w) => !w.at && days.get(w.episodeId))) return item;
  const watched = run.watched.map((w) => ({ ...w, at: w.at ?? days.get(w.episodeId) ?? null })).sort((a, b) => (a.at ?? "").localeCompare(b.at ?? ""));
  const ended = item.status === "finished" && watched.find((w) => w.episodeId === item.episodes.at(-1)?.id)?.at ? watched.at(-1)!.at : null;
  const dated = { ...run, watched, startedAt: run.startedAt ?? watched.find((w) => w.at)!.at, finishedAt: run.finishedAt ?? ended };
  return { ...item, runs: item.runs.map((r) => (r === run ? dated : r)) };
}

/** Adds the episodes of the file to the first watch, and a second watch if every one of them was seen again. */
function withEpisodes(item: MediaItem, past: Past, knowsAll: boolean, now: IsoDate): MediaItem {
  const seen = watchedIds(item);
  const news = past.episodes.filter((e) => !seen.has(idOf(e)));
  if (!news.length) return withDays(item, past);
  const listed = new Set(item.episodes.map((e) => e.id));
  const extra: Episode[] = news.filter((e) => !listed.has(idOf(e))).map((e) => ({ id: idOf(e), season: e.season, number: e.number, title: "", mins: 0, airDate: null }));
  const full = { ...item, episodes: extra.length ? mergeEpisodes(item.episodes, extra) : item.episodes };
  const before = currentRun(item);
  const watched = [...(before?.watched ?? []), ...news.map((e) => ({ episodeId: idOf(e), at: e.days[0] ?? null }))].sort((a, b) => (a.at ?? "").localeCompare(b.at ?? ""));
  const days = watched.flatMap((w) => w.at ?? []);
  const last = days.at(-1) ?? null;

  // The day of the end is only known if the last episode has one.
  const ended = watched.find((w) => w.episodeId === full.episodes.at(-1)?.id)?.at ? last : null;

  const left = full.episodes.filter((e) => !watched.some((w) => w.episodeId === e.id));
  const recent = last !== null && last >= addDays(now, -RECENT_DAYS);
  const status = left.length === 0 ? (knowsAll ? "finished" : past.state === "dropped" ? "dropped" : recent ? "active" : "finished") : left.some((e) => hasAired(e, now)) ? (past.state === "dropped" || !recent ? "dropped" : "active") : "active";
  const startedAt = [before?.startedAt, days[0]].filter((d): d is IsoDate => Boolean(d)).sort()[0] ?? null;
  const run = { ...(before ?? makeRun()), watched, startedAt, finishedAt: status === "finished" ? ended : null, progress: watched.length };
  const again = !before && status === "finished" && past.episodes.length > 0 && past.episodes.every((e) => e.days.length > 1);
  const second = again ? past.episodes.map((e) => ({ episodeId: idOf(e), at: e.days[1]! })).sort((a, b) => a.at.localeCompare(b.at)) : [];
  const rewatch = again ? [makeRun({ number: 2, watched: second, startedAt: second[0]!.at, finishedAt: second.at(-1)!.at, progress: second.length })] : [];
  const runs = [...item.runs.slice(0, -1), run, ...rewatch].map((r) => (r === run || rewatch.includes(r) ? { ...r, timeMins: minsOf(full, r) } : r));
  return { ...full, status, runs };
}

/** One title of the file, on the shelf. What you already wrote here stays; only what is missing is filled in. */
export function bringIn(past: Past, found: Found | null, own: MediaItem | null, now: IsoDate): MediaItem {
  const lives = lived(past, found, own, now);
  // A country written in the file was put there on purpose, so it wins over a guess.
  const item = past.country && past.country !== lives.country ? { ...lives, country: past.country } : lives;
  return past.highlights.length ? takeNoted(past.highlights)(item) : item;
}

/** The cover in the file goes where there is none. One of your very edition also takes the place of what the search guessed, never of your own photo. */
function takeCover(own: MediaItem, past: Past): MediaItem {
  const guessed = Boolean(past.isbn) && own.coverUrl?.startsWith("https://covers.openlibrary.org/");
  return past.coverUrl && past.coverUrl !== own.coverUrl && (!own.coverUrl || guessed) ? { ...own, coverUrl: past.coverUrl } : own;
}

function lived(past: Past, found: Found | null, own: MediaItem | null, now: IsoDate): MediaItem {
  const blank =
    (own && takeCover(own, past)) ??
    makeItem({
      kind: past.kind === "book" ? (past.bookKind ?? "book_fiction") : past.kind,
      title: past.title,
      creator: past.creator,
      year: past.year,
      totalUnits: past.pages,
      coverUrl: past.coverUrl,
      favorite: past.favorite,
      // Only an e-reader marks passages.
      format: past.highlights.length ? "Ebook" : null,
      status: past.kind === "tv" ? (past.state === "dropped" ? "dropped" : "queued") : (past.state ?? "queued"),
    });
  // Shows and movies take the name they have in your language. A book keeps the name of the edition you read.
  const named = found && !own && past.kind !== "book" ? { ...blank, title: found.hit.title, subtitle: found.hit.subtitle } : blank;
  const item = found ? describe(named, found, past.bookKind ?? found.hit.kind) : named;
  if (isSeries(item)) return withEpisodes(item, { ...past, episodes: fitNumbers(past.episodes, found?.details?.episodes.length ? found.details.episodes : item.episodes) }, Boolean(found?.details), now);
  if (own && (own.runs.length || own.status !== "queued" || past.state === "queued")) return item;
  if (past.state === "active" || (past.state === "dropped" && past.startedAt)) return { ...item, status: past.state, runs: [makeRun({ startedAt: past.startedAt, notes: past.notes })] };
  // Finished on a day nobody wrote down: it counts as finished, with no day made up for it.
  if (past.state !== "finished" || !past.finishedAt) return { ...item, status: past.state ?? "queued" };
  const movie = isMovie(item);
  const run = makeRun({ startedAt: past.startedAt, finishedAt: past.finishedAt, notes: past.notes, progress: movie ? 1 : (item.totalUnits ?? 0), timeMins: movie ? (item.minsPerUnit ?? 0) : 0 });
  return { ...item, status: "finished", runs: [run] };
}

/** Puts everything on the shelf at once, and says which titles changed. */
export function bringAll(all: Past[], found: (Found | null)[], before: MediaItem[], now: IsoDate): MediaItem[] {
  const items = [...before];
  const changed = new Map<string, MediaItem>();
  all.forEach((past, i) => {
    const own = findOwn(past, found[i] ?? null, items);
    const item = bringIn(past, found[i] ?? null, own, now);
    if (item === own) return;
    if (own) items[items.indexOf(own)] = item;
    else items.push(item);
    changed.set(item.id, item);
  });
  return [...changed.values()];
}
