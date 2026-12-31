import { z } from "zod";
import { route } from "@/server/http";
import { movieCountries } from "@/server/providers/tmdb";
import { authorCountries, gameCountries } from "@/server/providers/wikidata";

const list = (separator: string, each: z.ZodString) =>
  z
    .string()
    .default("")
    .transform((text) => text.split(separator).filter(Boolean))
    .pipe(z.array(each).max(40));

const numbers = list(",", z.string().regex(/^\d+$/));
const names = list("\n", z.string().max(200));

export const GET = route(z.object({ steam: numbers, titles: names, authors: names, movies: numbers }), async ({ steam, titles, authors, movies }) => {
  const [games, people, films] = await Promise.all([gameCountries(steam, titles), authorCountries(authors), movieCountries(movies)]);
  return { ...games, authors: people, movies: films };
});
