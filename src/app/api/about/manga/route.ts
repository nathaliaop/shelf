import { z } from "zod";
import { route } from "@/server/http";
import { mangaAbout } from "@/server/providers/anilist";

/** What a manga is about, by its number in AniList. */
export const GET = route(z.object({ id: z.string().regex(/^\d+$/) }), async ({ id }) => ({ about: await mangaAbout(id) }));
