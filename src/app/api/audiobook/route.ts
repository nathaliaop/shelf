import { z } from "zod";
import { route } from "@/server/http";
import { audiobookMins } from "@/server/providers/audible";

export const GET = route(z.object({ title: z.string().min(1).max(200), author: z.string().max(200).default("") }), async ({ title, author }) => ({ mins: await audiobookMins(title, author) }));
