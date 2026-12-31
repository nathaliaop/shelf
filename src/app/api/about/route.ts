import { z } from "zod";
import { route } from "@/server/http";
import { steamId } from "@/server/providers/deck";
import { steamAbout } from "@/server/providers/steam";

/** What a game is about, in the store's own words. By name when nobody knows its Steam id, for games of other platforms sold there too. */
export const GET = route(z.object({ steam: z.string().regex(/^\d+$/).optional(), title: z.string().min(1).max(200), lang: z.enum(["en", "pt"]) }), async ({ steam, title, lang }) => {
  const id = steam ?? (await steamId(title));
  return { about: id ? await steamAbout(id, lang) : "" };
});
