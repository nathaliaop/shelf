import { z } from "zod";
import { useEffect, useRef, useState } from "react";
import type { KnownDlc } from "@/domain/dlc";
import { isBook, isGame, isManga, isSeries } from "@/domain/kinds";
import { isWrittenIn } from "@/domain/text";
import { dlcSchema } from "@/domain/schema";
import type { MediaItem } from "@/domain/types";
import { locale } from "@/i18n";
import { STANDALONE } from "./capabilities";
import { cleanTitle } from "./countries";
import { callApi } from "./http";
import { asText, lasting } from "./lasting";
import { useTranslated } from "./translate";
import { askTvmaze } from "./tvmaze";
import { askWikipedia, type Sought } from "./wikipedia";

const answer = z.object({
  about: z.string().default(""),
  episodes: z.record(z.string(), z.string()).default({}),
  dlcs: z.array(dlcSchema.omit({ played: true, checked: true, guessed: true })).default([]),
});
type About = z.infer<typeof answer>;
const NOTHING: About = { about: "", episodes: {}, dlcs: [] };
const readAnswer = (value: unknown): About | undefined => answer.safeParse(value).data;
const kept = lasting("shelf:stories", readAnswer);
/** Apart, and for many games, so a game opens with its DLCs in place. */
const keptDlcs = lasting("shelf:dlcs", readAnswer, 1000);

/** Asks for what is not known or is old, once at a time. What is known shows at once, and nothing is ever waited for twice. */
export function useLookup<T>(memory: { get: (key: string) => T | undefined; isOld: (key: string) => boolean; set: (key: string, value: T) => void }, key: string | null, ask: () => Promise<T>): { value: T | undefined; asking: boolean } {
  const [failed, setFailed] = useState<string | null>(null);
  const [, arrived] = useState(0);
  const asked = useRef(ask);
  useEffect(() => void (asked.current = ask));
  useEffect(() => {
    if (STANDALONE || !key || !memory.isOld(key)) return;
    let gone = false;
    asked.current().then(
      (value) => {
        memory.set(key, value);
        if (!gone) arrived((n) => n + 1);
      },
      // The page is whole without it.
      () => !gone && setFailed(key),
    );
    return () => void (gone = true);
  }, [memory, key]);
  const value = key === null ? undefined : memory.get(key);
  return { value, asking: !STANDALONE && key !== null && value === undefined && failed !== key };
}

/** Empty while nobody has said, and with no path there is nobody to ask. */
function useAsked(path: string | null, memory = kept): About & { asking: boolean } {
  const { value, asking } = useLookup(memory, path, () => callApi(path!, answer));
  return { ...(value ?? NOTHING), asking };
}

const inStore = (item: MediaItem, what = ""): string | null => {
  const steam = item.source === "steam" ? item.externalId : (item.deck?.app ?? null);
  const title = cleanTitle(item.title).slice(0, 200);
  return title ? `/api/about${what}?${new URLSearchParams({ title, lang: locale(), ...(steam && { steam }) })}` : null;
};

const read = lasting("shelf:articles", asText);
/** The answer in your language if there is one: when ours is missing or in another, Wikipedia is asked before it is shown. What nobody wrote in it is translated, where the browser can. Null until it is known. */
function useInYourLanguage(path: string | null, sought: Sought): string | null {
  const { about, asking } = useAsked(path);
  const lang = locale();
  const { kind, title, author } = sought;
  const enough = Boolean(about) && isWrittenIn(about, lang);
  const wiki = useLookup(read, path && title && !asking && !enough ? JSON.stringify([kind, title, author, lang]) : null, async () => (await askWikipedia(sought, lang)) || (about ? "" : await askWikipedia(sought, lang === "pt" ? "en" : "pt")));
  return useTranslated(enough ? about : asking || wiki.asking ? null : wiki.value || about);
}

/** What a game is about. */
export const useAbout = (item: MediaItem): string | null => useInYourLanguage(inStore(item), { kind: "game", title: cleanTitle(item.title).slice(0, 200), author: "" });
/** What a book or a manga is about. */
export function useBookAbout(item: MediaItem): string | null {
  const work = item.source === "openlibrary" ? item.externalId : null;
  const title = cleanTitle(item.title).slice(0, 200);
  const author = item.creator.slice(0, 200);
  const manga = isManga(item) && item.source === "anilist" && item.externalId;
  const path = manga ? `/api/about/manga?${new URLSearchParams({ id: manga })}` : (isBook(item) || isManga(item)) && title ? `/api/about/book?${new URLSearchParams({ title, author, ...(work && { work }) })}` : null;
  return useInYourLanguage(path, { kind: "book", title, author });
}
/** The paid DLCs of a game, for when many are asked about in a row. */
export async function askDlcs(item: MediaItem): Promise<KnownDlc[]> {
  const path = inStore(item, "/dlc");
  if (!path) return [];
  const known = keptDlcs.isOld(path) ? undefined : keptDlcs.get(path);
  if (known) return known.dlcs;
  const said = await callApi(path, answer);
  keptDlcs.set(path, said);
  return said.dlcs;
}
/** Whether opening it would have to wait for its DLCs. */
export const hasDlcsKept = (item: MediaItem): boolean => {
  const path = inStore(item, "/dlc");
  return !path || keptDlcs.get(path) !== undefined;
};
/** The paid DLCs of a game, on its page. */
export const useDlcs = (item: MediaItem | undefined): { dlcs: KnownDlc[]; asking: boolean } => useAsked(item && isGame(item) ? inStore(item, "/dlc") : null, keptDlcs);

const onTmdb = (item: MediaItem, more: Record<string, string> = {}): string | null =>
  item.source === "tmdb" && item.externalId ? `/api/about/screen?${new URLSearchParams({ id: item.externalId, lang: locale(), ...more })}` : null;

/** What a movie is about. */
export function useMovieAbout(item: MediaItem): string | null {
  const { about, asking } = useAsked(onTmdb(item));
  return useTranslated(asking ? null : about);
}

const stories = lasting("shelf:episodes", (value) => z.record(z.string(), z.string()).safeParse(value).data);
/** What happens in each episode of a season, by its number. The ones TMDB has nothing about are looked for in TVmaze. */
export function useSeasonAbout(item: MediaItem, season: number, aired: number[]): Record<string, string> {
  const { episodes, asking } = useAsked(season ? onTmdb(item, { season: String(season) }) : null);
  const missing = isSeries(item) && season > 0 && !asking && aired.some((number) => !episodes[number]);
  const title = cleanTitle(item.title).slice(0, 200);
  const more = useLookup(stories, missing && title ? JSON.stringify([title, item.year, season]) : null, () => askTvmaze(title, item.year, season));
  return { ...more.value, ...Object.fromEntries(Object.entries(episodes).filter(([, text]) => text)) };
}
