import { z } from "zod";
import { useEffect, useState } from "react";
import type { MediaItem } from "@/domain/types";
import { locale } from "@/i18n";
import { STANDALONE } from "./capabilities";
import { cleanTitle } from "./countries";
import { callApi } from "./http";

const answer = z.object({ about: z.string(), episodes: z.record(z.string(), z.string()).default({}) });
type About = z.infer<typeof answer>;
const NOTHING: About = { about: "", episodes: {} };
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

/** What a game is about. */
export function useAbout(item: MediaItem): string {
  const steam = item.source === "steam" ? item.externalId : (item.deck?.app ?? null);
  const title = cleanTitle(item.title).slice(0, 200);
  return useAsked(title ? `/api/about?${new URLSearchParams({ title, lang: locale(), ...(steam && { steam }) })}` : null).about;
}

const onTmdb = (item: MediaItem, more: Record<string, string> = {}): string | null =>
  item.source === "tmdb" && item.externalId ? `/api/about/screen?${new URLSearchParams({ id: item.externalId, lang: locale(), ...more })}` : null;

/** What a movie is about. */
export const useMovieAbout = (item: MediaItem): string => useAsked(onTmdb(item)).about;
/** What happens in each episode of a season, by its number. */
export const useSeasonAbout = (item: MediaItem, season: number): Record<string, string> => useAsked(season ? onTmdb(item, { season: String(season) }) : null).episodes;
