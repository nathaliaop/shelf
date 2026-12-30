import { z } from "zod";
import { route } from "@/server/http";
import { steamAchievements } from "@/server/providers/steam";

const query = z.object({ steamId: z.string().regex(/^\d{17}$/), appId: z.string().regex(/^\d+$/), lang: z.enum(["en", "pt"]).default("en") });

export const GET = route(query, async ({ steamId, appId, lang }) => ({ achievements: await steamAchievements(steamId, appId, lang) }));
