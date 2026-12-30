import { z } from "zod";
import { countryCode, MEDIA_KINDS } from "@/domain/schema";
import { HttpError, route } from "@/server/http";
import { anilistDetails } from "@/server/providers/anilist";
import { openLibraryDetails } from "@/server/providers/openlibrary";
import { tmdbDetails } from "@/server/providers/tmdb";

const query = z.object({
  source: z.enum(["tmdb", "anilist", "openlibrary"]),
  id: z.string().regex(/^(\d+|\/works\/OL\d+W)$/),
  lang: z.enum(["en", "pt"]).default("en"),
  kind: z.enum(MEDIA_KINDS),
  country: countryCode.or(z.literal("")).default(""),
});

export const GET = route(query, async ({ source, id, kind, lang, country }) => {
  if (id.startsWith("/") !== (source === "openlibrary")) throw new HttpError(400, "bad_request");
  if (source === "openlibrary") return openLibraryDetails(id);
  return source === "anilist" ? anilistDetails(id, kind === "manga") : tmdbDetails(id, kind === "movie" || kind === "anime_movie" ? "movie" : "tv", lang, country);
});
