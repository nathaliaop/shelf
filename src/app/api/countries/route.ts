import { z } from "zod";
import { route } from "@/server/http";
import { gameCountries } from "@/server/providers/wikidata";

const list = (separator: string, each: z.ZodString) =>
  z
    .string()
    .default("")
    .transform((text) => text.split(separator).filter(Boolean))
    .pipe(z.array(each).max(40));

export const GET = route(z.object({ steam: list(",", z.string().regex(/^\d+$/)), titles: list("\n", z.string().max(200)) }), ({ steam, titles }) => gameCountries(steam, titles));
