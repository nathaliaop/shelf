import { z } from "zod";
import { normalizeTitle, opening } from "@/domain/text";
import type { SearchHit } from "@/services/search/types";
import { getJson, requireKey } from "../http";

const schema = z.object({
  results: z.array(z.object({ id: z.number(), name: z.string(), released: z.string().nullish(), background_image: z.string().nullish(), added: z.number().nullish() })),
});

/** On the lists of this many people. RAWG also has thousands of tiny games named after shows. */
const WELL_KNOWN = 50;

export async function searchRawg(query: string): Promise<SearchHit[]> {
  const url = new URL("https://api.rawg.io/api/games");
  url.search = new URLSearchParams({ key: requireKey("RAWG", "RAWG_API_KEY"), search: query, page_size: "12" }).toString();
  const { results } = await getJson("RAWG", url, schema);
  return results.map((g) => ({
    source: "rawg",
    externalId: String(g.id),
    kind: "game",
    title: g.name,
    subtitle: "",
    creator: "",
    year: g.released ? Number(g.released.slice(0, 4)) : null,
    coverUrl: g.background_image ?? null,
    wellKnown: (g.added ?? 0) >= WELL_KNOWN,
  }));
}

/** What a game is about, for those the Steam store does not sell. Only in English. */
export async function rawgAbout(title: string): Promise<string> {
  const same = (await searchRawg(title)).find((hit) => normalizeTitle(hit.title) === normalizeTitle(title));
  if (!same) return "";
  const url = new URL(`https://api.rawg.io/api/games/${same.externalId}`);
  url.search = new URLSearchParams({ key: requireKey("RAWG", "RAWG_API_KEY") }).toString();
  const { description_raw } = await getJson("RAWG", url, z.object({ description_raw: z.string().nullish() }));
  return opening(description_raw ?? "");
}
