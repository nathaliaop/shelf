import { z } from "zod";
import { isBook } from "@/domain/kinds";
import type { MediaItem } from "@/domain/types";
import { locale } from "@/i18n";
import { STANDALONE } from "./capabilities";
import { callApi } from "./http";

const coverSchema = z.object({ url: z.string(), title: z.string().default(""), edition: z.string(), year: z.number().nullable() });
export type EditionCover = z.infer<typeof coverSchema>;

/** Only a book found in the search has editions to show. */
export const hasEditionCovers = (item: MediaItem): boolean => !STANDALONE && isBook(item) && item.source === "openlibrary" && item.externalId !== null;

export async function editionCovers(item: Pick<MediaItem, "externalId">): Promise<EditionCover[]> {
  const params = new URLSearchParams({ id: item.externalId ?? "", lang: locale() });
  return (await callApi(`/api/covers?${params}`, z.object({ covers: z.array(coverSchema) }))).covers;
}

/** The same picture, small enough for a row of them. */
export const smallCover = (url: string): string => url.replace(/-L\.jpg$/, "-M.jpg");
