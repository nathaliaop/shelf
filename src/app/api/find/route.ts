import { z } from "zod";
import { route } from "@/server/http";
import { findTmdb } from "@/server/providers/tmdb";

const query = z.object({
  by: z.enum(["tmdb", "tvdb", "imdb"]),
  id: z.string().regex(/^(\d+|tt\d+)$/),
  kind: z.enum(["tv", "movie"]),
  lang: z.enum(["en", "pt"]).default("en"),
});

/** A title by the number another app knew it by. */
export const GET = route(query, async ({ by, id, kind, lang }) => ({ hits: await findTmdb(by, id, kind, lang) }));
