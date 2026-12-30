import { z } from "zod";
import { route } from "@/server/http";
import { editionCovers } from "@/server/providers/openlibrary";

export const GET = route(z.object({ id: z.string().regex(/^\/works\/OL\d+W$/), lang: z.enum(["en", "pt"]).default("en") }), async ({ id, lang }) => ({ covers: await editionCovers(id, lang) }));
