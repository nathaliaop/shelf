import { z } from "zod";
import { countryCode } from "@/domain/schema";
import { route } from "@/server/http";
import { comingMovies } from "@/server/providers/tmdb";

/** Movies about to come out near you. */
export const GET = route(z.object({ country: countryCode, from: z.iso.date(), lang: z.enum(["en", "pt"]) }), async ({ country, from, lang }) => ({ movies: await comingMovies(country, from, lang) }));
