import { z } from "zod";
import { route } from "@/server/http";
import { searchAnilist } from "@/server/providers/anilist";
import { searchOpenLibrary } from "@/server/providers/openlibrary";
import { searchRawg } from "@/server/providers/rawg";
import { searchTmdb } from "@/server/providers/tmdb";
import type { Locale } from "@/i18n";
import type { SearchHit } from "@/services/search/types";

const query = z.object({
  q: z.string().trim().min(1).max(120),
  lang: z.enum(["en", "pt"]).default("en"),
  category: z.enum(["books", "manga", "anime", "tv", "movies", "games"]),
});

const PROVIDERS: Record<z.infer<typeof query>["category"], (q: string, lang: Locale) => Promise<SearchHit[]>> = {
  books: searchOpenLibrary,
  manga: (q) => searchAnilist(q, "MANGA"),
  anime: (q) => searchAnilist(q, "ANIME"),
  tv: (q, lang) => searchTmdb(q, "tv", lang),
  movies: (q, lang) => searchTmdb(q, "movie", lang),
  games: searchRawg,
};

export const GET = route(query, async ({ q, category, lang }) => ({ hits: await PROVIDERS[category](q, lang) }));
