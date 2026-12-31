import { z } from "zod";
import { addDays, toIso } from "@/domain/dates";
import { opening } from "@/domain/text";
import type { Episode } from "@/domain/types";
import type { Details, SearchHit } from "@/services/search/types";
import { getJson, HttpError } from "../http";

const API = "https://graphql.anilist.co";
const post = <T extends z.ZodType>(query: string, variables: Record<string, unknown>, schema: T): Promise<z.infer<T>> =>
  getJson("AniList", API, schema, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query, variables }),
  });

const title = z.object({ romaji: z.string().nullish(), english: z.string().nullish(), native: z.string().nullish() });
const searchSchema = z.object({
  data: z.object({
    Page: z.object({
      media: z.array(
        z.object({
          id: z.number(),
          title,
          format: z.string().nullish(),
          startDate: z.object({ year: z.number().nullish() }).nullish(),
          coverImage: z.object({ large: z.string().nullish() }).nullish(),
          duration: z.number().nullish(),
          chapters: z.number().nullish(),
          volumes: z.number().nullish(),
          popularity: z.number().nullish(),
          studios: z.object({ nodes: z.array(z.object({ name: z.string() })) }).nullish(),
          staff: z.object({ nodes: z.array(z.object({ name: z.object({ full: z.string().nullish() }) })) }).nullish(),
        }),
      ),
    }),
  }),
});
/** On the lists of this many people. */
const WELL_KNOWN = 5000;
const SEARCH = `query ($q: String, $type: MediaType, $formats: [MediaFormat]) {
  Page(perPage: 12) {
    media(search: $q, type: $type, format_not_in: $formats, isAdult: false) {
      id title { romaji english native } format startDate { year } coverImage { large }
      duration chapters volumes popularity studios(isMain: true) { nodes { name } } staff(perPage: 1) { nodes { name { full } } }
    }
  }
}`;

export async function searchAnilist(query: string, type: "ANIME" | "MANGA"): Promise<SearchHit[]> {
  const { data } = await post(SEARCH, { q: query, type, formats: type === "MANGA" ? ["NOVEL"] : ["MUSIC"] }, searchSchema);
  return data.Page.media.flatMap((m) => {
    const native = m.title.native ?? m.title.romaji ?? m.title.english;
    if (!native) return [];
    const english = m.title.english ?? m.title.romaji ?? "";
    const movie = m.format === "MOVIE" || m.format === "ONE_SHOT";
    return [
      {
        source: "anilist" as const,
        externalId: String(m.id),
        kind: type === "MANGA" ? ("manga" as const) : movie ? ("anime_movie" as const) : ("anime_tv" as const),
        title: native,
        subtitle: english === native ? "" : english,
        creator: (type === "MANGA" ? m.staff?.nodes[0]?.name.full : m.studios?.nodes[0]?.name) ?? "",
        year: m.startDate?.year ?? null,
        coverUrl: m.coverImage?.large ?? null,
        wellKnown: (m.popularity ?? 0) >= WELL_KNOWN,
        totalUnits: type === "MANGA" ? (m.chapters ?? null) : null,
        totalVolumes: type === "MANGA" ? (m.volumes ?? null) : null,
        minsPerUnit: type === "ANIME" ? (m.duration ?? null) : null,
      },
    ];
  });
}

const detailsQuery = `query ($id: Int) {
  Media(id: $id) { episodes duration format countryOfOrigin startDate { year month day } nextAiringEpisode { airingAt episode } }
}`;
const detailsSchema = z.object({
  data: z.object({
    Media: z
      .object({
        episodes: z.number().nullish(),
        duration: z.number().nullish(),
        format: z.string().nullish(),
        countryOfOrigin: z.string().nullish(),
        startDate: z.object({ year: z.number().nullish(), month: z.number().nullish(), day: z.number().nullish() }).nullish(),
        nextAiringEpisode: z.object({ airingAt: z.number(), episode: z.number() }).nullish(),
      })
      .nullable(),
  }),
});

/** AniList knows how many episodes there are and when the next one airs, not their names. */
export async function anilistDetails(id: string, isManga = false): Promise<Details> {
  const media = (await post(detailsQuery, { id: Number(id) }, detailsSchema)).data.Media;
  if (!media) throw new HttpError(404, "not_listed", "AniList");
  const country = media.countryOfOrigin ?? null;
  if (isManga) return { country, episodes: [] };
  const mins = media.duration ?? 24;
  if (media.format === "MOVIE") {
    const { year, month, day } = media.startDate ?? {};
    const releaseDate = year && month && day ? `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}` : null;
    return { country, minsPerUnit: mins, releaseDate, episodes: [] };
  }
  const next = media.nextAiringEpisode;
  const total = Math.max(media.episodes ?? 0, next?.episode ?? 0);
  const nextDate = next ? toIso(new Date(next.airingAt * 1000)) : null;
  const episodes: Episode[] = Array.from({ length: total }, (_, i) => {
    const number = i + 1;
    return {
      id: `s1e${number}`,
      season: 1,
      number,
      title: "",
      mins,
      airDate: next && nextDate && number >= next.episode ? addDays(nextDate, (number - next.episode) * 7) : null,
    };
  });
  return { country, minsPerUnit: mins, episodes };
}

/** What a manga is about, without the spoilers it hides. Only in English. */
export async function mangaAbout(id: string): Promise<string> {
  const { data } = await post("query ($id: Int) { Media(id: $id, type: MANGA) { description(asHtml: false) } }", { id: Number(id) }, z.object({ data: z.object({ Media: z.object({ description: z.string().nullish() }).nullable() }) }));
  return opening((data.Media?.description ?? "").replace(/~!.*?!~/gs, ""));
}
