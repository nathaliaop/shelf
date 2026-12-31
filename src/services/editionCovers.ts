import { z } from "zod";
import { isBook } from "@/domain/kinds";
import type { MediaItem } from "@/domain/types";
import { locale } from "@/i18n";
import { STANDALONE } from "./capabilities";
import { callApi } from "./http";

const coverSchema = z.object({ url: z.string(), title: z.string().default(""), edition: z.string(), year: z.number().nullable() });
export type EditionCover = z.infer<typeof coverSchema>;

/** Every book can look up edition covers (Open Library + Apple Books). */
export const hasEditionCovers = (item: MediaItem): boolean => !STANDALONE && isBook(item);

export async function editionCovers(item: Pick<MediaItem, "externalId" | "title" | "creator">): Promise<EditionCover[]> {
  const params = new URLSearchParams({ lang: locale() });
  if (item.externalId && /^\/works\/OL\d+W$/.test(item.externalId)) params.set("id", item.externalId);
  if (item.title.trim()) params.set("title", item.title.trim().slice(0, 240));
  if (item.creator.trim()) params.set("author", item.creator.trim().slice(0, 200));
  return (await callApi(`/api/covers?${params}`, z.object({ covers: z.array(coverSchema) }))).covers;
}

/** The same picture, small enough for a row of them. */
export const smallCover = (url: string): string => url.replace(/-L\.jpg$/, "-M.jpg").replace(/\/600x600bb\.jpg$/, "/200x200bb.jpg");
