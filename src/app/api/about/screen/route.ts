import { z } from "zod";
import { route } from "@/server/http";
import { tmdbAbout } from "@/server/providers/tmdb";

/** What a movie is about, or each episode of a season, by its number. */
export const GET = route(z.object({ id: z.string().regex(/^\d+$/), season: z.coerce.number().int().min(1).max(999).optional(), lang: z.enum(["en", "pt"]) }), ({ id, season, lang }) => tmdbAbout(id, season ?? null, lang));
