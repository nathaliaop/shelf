import { searchRawg } from "@/server/providers/rawg";
import { searchTmdb } from "@/server/providers/tmdb";
import type { SearchHit } from "@/services/search/types";

export const dynamic = "force-static";

/** A fixed list, asked once when the site is built: what the catalogues have for the sample diary. */
const ASK: [string, (q: string) => Promise<SearchHit[]>][] = [
  ...["The Batman Part II", "Perfect Days", "Drive My Car"].map((q): (typeof ASK)[number] => [q, (x) => searchTmdb(x, "movie", "en")]),
  ...["Zelda Echoes of Wisdom", "Super Mario Bros. Wonder", "Astro Bot", "Fire Emblem Three Houses", "Metaphor"].map((q): (typeof ASK)[number] => [q, searchRawg]),
  ...["Metaphor", "Elden Ring", "Black Myth Wukong", "Clair Obscur Expedition 33", "The Last of Us", "Persona 5", "God of War Ragnarok", "Final Fantasy VII Rebirth", "Severance", "Andor"].flatMap((q): (typeof ASK)[number][] => [
    [q, (x) => searchTmdb(x, "tv", "en")],
    [q, (x) => searchTmdb(x, "movie", "en")],
    [q, searchRawg],
  ]),
];

export async function GET(): Promise<Response> {
  const found = await Promise.all(
    ASK.map(async ([q, search]) => ({ q, hits: await search(q).then((hits) => hits.slice(0, 5).map(({ source, title, year, coverUrl, wellKnown }) => ({ source, title, year, coverUrl, wellKnown })), () => "failed") })),
  );
  return Response.json(found);
}
