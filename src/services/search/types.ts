import { z } from "zod";
import { SERVER_ERRORS } from "@/i18n/errors";
import { countryCode, MEDIA_KINDS, SOURCES, episodeSchema } from "@/domain/schema";

/** What every metadata provider is translated into. Shared by the server and the browser. */
export const searchHitSchema = z.object({
  source: z.enum(SOURCES),
  externalId: z.string().nullable(),
  kind: z.enum(MEDIA_KINDS),
  title: z.string().min(1),
  subtitle: z.string(),
  creator: z.string(),
  year: z.number().int().nullable(),
  coverUrl: z.string().nullable(),
  totalUnits: z.number().int().nonnegative().nullish(),
  totalVolumes: z.number().int().nonnegative().nullish(),
  minsPerUnit: z.number().int().nonnegative().nullish(),
  provider: z.string().optional(),
  country: countryCode.nullish(),
  /** A game many people have, and not something small with a borrowed name. */
  wellKnown: z.boolean().optional(),
});
export type SearchHit = z.infer<typeof searchHitSchema>;
export const searchResponseSchema = z.object({ hits: z.array(searchHitSchema) });

/** The second request, made only for a title you add or refresh. */
export const detailsSchema = z.object({
  creator: z.string().optional(),
  country: countryCode.nullish(),
  minsPerUnit: z.number().int().nonnegative().nullish(),
  releaseDate: z.iso.date().nullish(),
  episodes: z.array(episodeSchema),
});
export type Details = z.infer<typeof detailsSchema>;
export const errorSchema = z.object({ error: z.enum(SERVER_ERRORS), service: z.string().default("") });
