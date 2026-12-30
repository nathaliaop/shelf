import { z } from "zod";
import { route } from "@/server/http";
import { deckReport } from "@/server/providers/deck";

export const GET = route(z.object({ steam: z.string().regex(/^\d+$/).optional(), title: z.string().min(1).max(200) }), ({ steam, title }) => deckReport(steam, title));
