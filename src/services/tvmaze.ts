import { z } from "zod";
import { normalizeTitle, opening } from "@/domain/text";

const schema = z.object({
  name: z.string(),
  premiered: z.string().nullish(),
  _embedded: z.object({ episodes: z.array(z.object({ season: z.number(), number: z.number().nullish(), summary: z.string().nullish() })) }),
});

/** What happens in each episode of a season, by number. Nothing if the show found is another one. */
export function storiesFrom(answer: unknown, title: string, year: number | null, season: number): Record<string, string> {
  const show = schema.safeParse(answer);
  if (!show.success || normalizeTitle(show.data.name) !== normalizeTitle(title)) return {};
  const began = Number(show.data.premiered?.slice(0, 4));
  if (year && began && Math.abs(began - year) > 1) return {};
  const told = show.data._embedded.episodes.filter((e) => e.season === season && e.number && e.summary);
  return Object.fromEntries(told.map((e) => [String(e.number), opening(e.summary!.replace(/&amp;/g, "&"))]));
}

/** Open to anyone, straight from the browser. In English. */
export async function askTvmaze(title: string, year: number | null, season: number): Promise<Record<string, string>> {
  const response = await fetch(`https://api.tvmaze.com/singlesearch/shows?${new URLSearchParams({ q: title, embed: "episodes" })}`, { signal: AbortSignal.timeout(8000) });
  return response.ok ? storiesFrom(await response.json(), title, year, season) : {};
}
