import { z } from "zod";
import { route } from "@/server/http";
import { appleBookCovers } from "@/server/providers/appleBooks";
import { editionCovers, openLibraryCoversByTitle } from "@/server/providers/openlibrary";
import type { EditionCover } from "@/services/editionCovers";

const query = z
  .object({
    id: z.string().regex(/^\/works\/OL\d+W$/).optional(),
    title: z.string().max(240).optional(),
    author: z.string().max(200).optional(),
    lang: z.enum(["en", "pt"]).default("en"),
  })
  .refine((q) => Boolean(q.id || q.title?.trim()), { message: "id or title required" });

export const GET = route(query, async ({ id, title = "", author = "", lang }) => {
  const [ol, apple] = await Promise.all([
    id ? editionCovers(id, lang).catch(() => []) : title.trim() ? openLibraryCoversByTitle(title, author, lang).catch(() => []) : Promise.resolve([]),
    title.trim() ? appleBookCovers(title, author, lang).catch(() => []) : Promise.resolve([]),
  ]);
  const extraOl = id && ol.length < 3 && title.trim() ? await openLibraryCoversByTitle(title, author, lang, id).catch(() => []) : [];
  const seen = new Set<string>();
  const covers: EditionCover[] = [];
  for (const c of [...apple, ...ol, ...extraOl]) {
    if (seen.has(c.url)) continue;
    seen.add(c.url);
    covers.push(c);
  }
  return { covers };
});
