import { z } from "zod";
import { route } from "@/server/http";
import { bookAbout } from "@/server/providers/openlibrary";

/** What a book is about. By title and author when it did not come from the catalogue. */
export const GET = route(z.object({ work: z.string().regex(/^\/works\/OL\d+W$/).optional(), title: z.string().min(1).max(200), author: z.string().max(200).default("") }), async ({ work, title, author }) => ({ about: await bookAbout(work ?? null, title, author) }));
