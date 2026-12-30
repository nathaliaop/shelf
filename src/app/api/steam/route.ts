import { z } from "zod";
import { route } from "@/server/http";
import { steamGames } from "@/server/providers/steam";

export const GET = route(z.object({ steamId: z.string().regex(/^\d{17}$/) }), async ({ steamId }) => ({ games: await steamGames(steamId) }));
