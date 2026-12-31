import { z } from "zod";
import { route } from "@/server/http";
import { steamId } from "@/server/providers/deck";
import { rawgAbout } from "@/server/providers/rawg";
import { steamAbout } from "@/server/providers/steam";

/** What a game is about, in the store's own words. By name when nobody knows its Steam id, and from RAWG for what the store does not sell. */
export const GET = route(z.object({ steam: z.string().regex(/^\d+$/).optional(), title: z.string().min(1).max(200), lang: z.enum(["en", "pt"]) }), async ({ steam, title, lang }) => {
  const id = steam ?? (await steamId(title));
  const inStore = id ? await steamAbout(id, lang) : "";
  // Games of one console only are not sold there.
  return { about: inStore || (await rawgAbout(title).catch(() => "")) };
});
