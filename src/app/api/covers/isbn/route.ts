import { z } from "zod";
import { EDITION_CODE } from "@/domain/text";
import { route } from "@/server/http";
import { isbnCover } from "@/server/providers/isbnCover";

export const GET = route(z.object({ isbn: z.string().regex(EDITION_CODE) }), async ({ isbn }) => ({ url: await isbnCover(isbn) }));
