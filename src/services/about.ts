import { z } from "zod";
import { useEffect, useState } from "react";
import type { KnownDlc } from "@/domain/dlc";
import { isBook, isGame } from "@/domain/kinds";
import { dlcSchema } from "@/domain/schema";
import type { MediaItem } from "@/domain/types";
import { locale } from "@/i18n";
import { STANDALONE } from "./capabilities";
import { cleanTitle } from "./countries";
import { callApi } from "./http";

const answer = z.object({
  about: z.string().default(""),
  episodes: z.record(z.string(), z.string()).default({}),
  dlcs: z.array(dlcSchema.omit({ played: true })).default([]),
});
type About = z.infer<typeof answer>;
const NOTHING: About = { about: "", episodes: {}, dlcs: [] };
/** Kept until the page is closed. It is not yours, so it stays out of the diary. */
const kept = new Map<string, About>();

/** Asked for when it is opened. Empty while nobody has said, and with no path there is nobody to ask. */
function useAsked(path: string | null): About {
  const [, arrived] = useState("");
  useEffect(() => {
    if (STANDALONE || !path || kept.has(path)) return;
    let gone = false;
    callApi(path, answer).then(
      (about) => {
        kept.set(path, about);
        if (!gone) arrived(path);
      },
      // The page is whole without it.
      () => {},
    );
    return () => void (gone = true);
  }, [path]);
  return (path && kept.get(path)) || NOTHING;
}

const inStore = (item: MediaItem, what = ""): string | null => {
  const steam = item.source === "steam" ? item.externalId : (item.deck?.app ?? null);
  const title = cleanTitle(item.title).slice(0, 200);
  return title ? `/api/about${what}?${new URLSearchParams({ title, lang: locale(), ...(steam && { steam }) })}` : null;
};

/** What a game is about. */
export const useAbout = (item: MediaItem): string => useAsked(inStore(item)).about;
/** What a book is about. Manga have their own catalogue. */
export function useBookAbout(item: MediaItem): string {
  const work = item.source === "openlibrary" ? item.externalId : null;
  const title = cleanTitle(item.title).slice(0, 200);
  return useAsked(isBook(item) && title ? `/api/about/book?${new URLSearchParams({ title, author: item.creator.slice(0, 200), ...(work && { work }) })}` : null).about;
}
/** The paid DLCs of a game. */
export const useDlcs = (item: MediaItem | undefined): KnownDlc[] => useAsked(item && isGame(item) ? inStore(item, "/dlc") : null).dlcs;

const onTmdb = (item: MediaItem, more: Record<string, string> = {}): string | null =>
  item.source === "tmdb" && item.externalId ? `/api/about/screen?${new URLSearchParams({ id: item.externalId, lang: locale(), ...more })}` : null;

/** What a movie is about. */
export const useMovieAbout = (item: MediaItem): string => useAsked(onTmdb(item)).about;
/** What happens in each episode of a season, by its number. */
export const useSeasonAbout = (item: MediaItem, season: number): Record<string, string> => useAsked(season ? onTmdb(item, { season: String(season) }) : null).episodes;
