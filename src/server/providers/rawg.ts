import { z } from "zod";
import type { SearchHit } from "@/services/search/types";
import { getJson, requireKey } from "../http";

const schema = z.object({
  results: z.array(z.object({ id: z.number(), name: z.string(), released: z.string().nullish(), background_image: z.string().nullish() })),
});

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
  }));
}
