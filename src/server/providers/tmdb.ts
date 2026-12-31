import { z } from "zod";
import { UNDATED } from "@/domain/progress";
import type { Episode } from "@/domain/types";
import type { Locale } from "@/i18n";
import type { Details, SearchHit } from "@/services/search/types";
import { getJson, requireKey } from "../http";
import { directorCountries } from "./wikidata";

const LANGUAGE: Record<Locale, string> = { en: "en-US", pt: "pt-BR" };
const API = "https://api.themoviedb.org/3";
const yearFrom = (date?: string | null): number | null => (date ? Number(date.slice(0, 4)) || null : null);
const poster = (path?: string | null): string | null => (path ? `https://image.tmdb.org/t/p/w342${path}` : null);

const request = <T extends z.ZodType>(path: string, schema: T, params: Record<string, string> = {}): Promise<z.infer<T>> => {
  const key = requireKey("TMDB", "TMDB_API_KEY");
  const url = new URL(API + path);
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
  // v4 read tokens are long JWTs and go in a header; v3 keys go in the query.
  const bearer = key.startsWith("ey");
  if (!bearer) url.searchParams.set("api_key", key);
  return getJson("TMDB", url, schema, bearer ? { headers: { Authorization: `Bearer ${key}` } } : undefined);
};

const titleSchema = z.object({
  id: z.number(),
  title: z.string().optional(),
  name: z.string().optional(),
  original_title: z.string().optional(),
  original_name: z.string().optional(),
  original_language: z.string().optional(),
  release_date: z.string().nullish(),
  first_air_date: z.string().nullish(),
  poster_path: z.string().nullish(),
  genre_ids: z.array(z.number()).optional(),
  vote_count: z.number().nullish(),
  genres: z.array(z.object({ id: z.number() })).optional(),
});
/** Rated by this many people. */
const WELL_KNOWN = 100;
const searchSchema = z.object({ results: z.array(titleSchema) });

function toHit(r: z.infer<typeof titleSchema>, kind: "tv" | "movie" | "anime_tv" | "anime_movie"): SearchHit[] {
  const title = r.title ?? r.name;
  const original = r.original_title ?? r.original_name ?? "";
  if (!title) return [];
  return [
    {
      source: "tmdb",
      externalId: String(r.id),
      kind,
      title,
      subtitle: original === title ? "" : original,
      creator: "",
      year: yearFrom(r.release_date ?? r.first_air_date),
      coverUrl: poster(r.poster_path),
      wellKnown: (r.vote_count ?? 0) >= WELL_KNOWN,
    },
  ];
}

export async function searchTmdb(query: string, kind: "tv" | "movie", language: Locale): Promise<SearchHit[]> {
  const { results } = await request(`/search/${kind}`, searchSchema, { query, include_adult: "false", language: LANGUAGE[language] });
  return results.slice(0, 12).flatMap((r) => toHit(r, kind));
}

const ANIMATION = 16;
const kindOf = <K extends "tv" | "movie">(r: z.infer<typeof titleSchema>, kind: K): K | `anime_${K}` =>
  r.original_language === "ja" && (r.genre_ids?.includes(ANIMATION) || r.genres?.some((g) => g.id === ANIMATION)) ? `anime_${kind}` : kind;
/** Four months ahead. */
const COMING_DAYS = 120;
const foundSchema = z.object({ tv_results: z.array(titleSchema).default([]), movie_results: z.array(titleSchema).default([]) });

/** The title another catalogue knows by this number. Japanese animation goes to the anime page. */
export async function findTmdb(by: "tmdb" | "tvdb" | "imdb", id: string, kind: "tv" | "movie", language: Locale): Promise<SearchHit[]> {
  const params = { language: LANGUAGE[language] };
  const found = by === "tmdb" ? [await request(`/${kind}/${id}`, titleSchema, params)] : (await request(`/find/${id}`, foundSchema, { ...params, external_source: `${by}_id` }))[`${kind}_results`];
  return found.flatMap((r) => toHit(r, kindOf(r, kind)));
}

/** The movies most looked for among those about to come out in that country, the nearest first. */
export async function comingMovies(country: string, from: string, language: Locale): Promise<{ hit: SearchHit; date: string }[]> {
  const until = new Date(Date.parse(from) + COMING_DAYS * 86_400_000).toISOString().slice(0, 10);
  const { results } = await request("/discover/movie", searchSchema, {
    language: LANGUAGE[language],
    region: country,
    sort_by: "popularity.desc",
    include_adult: "false",
    with_release_type: "2|3",
    "release_date.gte": from,
    "release_date.lte": until,
    // Not the old ones that go back to theaters.
    "primary_release_date.gte": `${Number(from.slice(0, 4)) - 1}${from.slice(4)}`,
  });
  return results
    .flatMap((r) => (r.release_date && r.release_date > from && r.poster_path ? toHit(r, kindOf(r, "movie")).map((hit) => ({ hit, date: r.release_date! })) : []))
    .sort((a, b) => a.date.localeCompare(b.date));
}

const movieSchema = z.object({
  origin_country: z.array(z.string()).default([]),
  runtime: z.number().nullish(),
  release_date: z.string().nullish(),
  release_dates: z.object({ results: z.array(z.object({ iso_3166_1: z.string(), release_dates: z.array(z.object({ type: z.number(), release_date: z.string() })) })) }).optional(),
  production_companies: z.array(z.object({ origin_country: z.string().default("") })).default([]),
  credits: z.object({ crew: z.array(z.object({ job: z.string(), name: z.string() })) }).optional(),
});
const showSchema = z.object({
  origin_country: z.array(z.string()).default([]),
  created_by: z.array(z.object({ name: z.string() })).default([]),
  episode_run_time: z.array(z.number()).default([]),
  seasons: z.array(z.object({ season_number: z.number() })).default([]),
});
const seasonSchema = z.object({
  season_number: z.number(),
  episodes: z.array(z.object({ episode_number: z.number(), name: z.string(), runtime: z.number().nullish(), air_date: z.string().nullish() })),
});

/** TMDB lists the countries of a co-production by letter, not by weight. The one with the most companies in it leads, and a tie goes to where the director is from. */
async function mainCountry(id: string, { origin_country: all, production_companies }: z.infer<typeof movieSchema>): Promise<string | null> {
  if (all.length < 2) return all[0] ?? null;
  const weight = (country: string): number => production_companies.filter((c) => c.origin_country === country).length;
  const most = Math.max(...all.map(weight));
  const lead = all.filter((country) => weight(country) === most);
  if (lead.length === 1) return lead[0]!;
  const from = await directorCountries(id).catch((): string[] => []);
  return lead.find((country) => from.includes(country)) ?? lead[0]!;
}
/** Of these movies, the ones whose first listed country is not the main one. */
export async function movieCountries(ids: string[]): Promise<Record<string, { was: string; is: string }>> {
  const answers = await Promise.all(
    ids.map(async (id) => {
      const movie = await request(`/movie/${id}`, movieSchema).catch(() => null);
      const is = movie && (await mainCountry(id, movie));
      const was = movie?.origin_country[0];
      return is && was && is !== was ? [[id, { was, is }] as const] : [];
    }),
  );
  return Object.fromEntries(answers.flat());
}

/** The first day in theaters in that country (types 2 and 3), or the date TMDB leads with. */
function releaseNear(movie: z.infer<typeof movieSchema>, country: string): string | null {
  const local = movie.release_dates?.results.find((r) => r.iso_3166_1 === country)?.release_dates ?? [];
  const inTheaters = local.filter((d) => d.type === 2 || d.type === 3).map((d) => d.release_date.slice(0, 10)).sort();
  return inTheaters[0] || movie.release_date || null;
}

/** TMDB lets one request carry up to 20 seasons. */
const PER_REQUEST = 20;

export async function tmdbDetails(id: string, kind: "tv" | "movie", language: Locale, country = ""): Promise<Details> {
  if (kind === "movie") {
    const movie = await request(`/movie/${id}`, movieSchema, { append_to_response: "credits,release_dates" });
    return {
      creator: movie.credits?.crew.filter((c) => c.job === "Director").map((c) => c.name).join(", ") ?? "",
      country: await mainCountry(id, movie),
      minsPerUnit: movie.runtime ?? null,
      releaseDate: releaseNear(movie, country),
      episodes: [],
    };
  }
  const show = await request(`/tv/${id}`, showSchema);
  const numbers = show.seasons.map((s) => s.season_number).filter((n) => n > 0);
  const batches = Array.from({ length: Math.ceil(numbers.length / PER_REQUEST) }, (_, i) => numbers.slice(i * PER_REQUEST, (i + 1) * PER_REQUEST));
  const answers = await Promise.all(
    batches.map((batch) => request(`/tv/${id}`, z.record(z.string(), z.unknown()), { append_to_response: batch.map((n) => `season/${n}`).join(","), language: LANGUAGE[language] })),
  );
  const episodes = answers.flatMap((answer) =>
    Object.entries(answer).flatMap(([key, value]): Episode[] => {
      const season = key.startsWith("season/") ? seasonSchema.safeParse(value) : null;
      if (!season?.success) return [];
      return season.data.episodes.map((e) => ({
        id: `s${season.data.season_number}e${e.episode_number}`,
        season: season.data.season_number,
        number: e.episode_number,
        title: e.name,
        mins: e.runtime ?? show.episode_run_time[0] ?? 45,
        // An episode with no date yet has not been scheduled: keep it out of "ready".
        airDate: e.air_date || UNDATED,
      }));
    }),
  );
  return { creator: show.created_by.map((c) => c.name).join(", "), country: show.origin_country[0] ?? null, episodes: episodes.sort((a, b) => a.season - b.season || a.number - b.number) };
}

const aboutSchema = z.object({ overview: z.string().nullish(), episodes: z.array(z.object({ episode_number: z.number(), overview: z.string().nullish() })).default([]) });

/** The story in your language, and in English where nobody has translated it. */
export async function tmdbAbout(id: string, season: number | null, language: Locale): Promise<{ about: string; episodes: Record<number, string> }> {
  const ask = async (lang: Locale): Promise<{ about: string; episodes: Record<number, string> }> => {
    const { overview, episodes } = await request(season ? `/tv/${id}/season/${season}` : `/movie/${id}`, aboutSchema, { language: LANGUAGE[lang] });
    return { about: overview ?? "", episodes: Object.fromEntries(episodes.map((e) => [e.episode_number, e.overview ?? ""])) };
  };
  const mine = await ask(language);
  const whole = season ? Object.values(mine.episodes).every(Boolean) : mine.about;
  if (whole || language === "en") return mine;
  const english = await ask("en").catch(() => mine);
  return { about: mine.about || english.about, episodes: Object.fromEntries(Object.entries(mine.episodes).map(([number, text]) => [number, text || (english.episodes[Number(number)] ?? "")])) };
}
