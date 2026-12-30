import { z } from "zod";
import { countryCode } from "@/domain/schema";
import type { MediaItem } from "@/domain/types";
import { editItem } from "@/store/shelfStore";
import { STANDALONE } from "./capabilities";
import { callApi } from "./http";

const codes = z.record(z.string(), countryCode);
export const gameCountriesSchema = z.object({ steam: codes, titles: codes });
/** Countries by Steam id and by title. */
export type GameCountries = z.infer<typeof gameCountriesSchema>;

const AT_ONCE = 40;
const tried = new Set<string>();
export const cleanTitle = (title: string): string => title.replace(/[™®©]/g, "").replace(/\s+/g, " ").trim();

/** Nowhere games are searched says where they were made. Asks once for all that do not know, quietly. */
export async function findCountries(items: MediaItem[]): Promise<void> {
  if (STANDALONE) return;
  const games = items.filter((i) => i.kind === "game" && !i.country && !tried.has(i.id));
  for (const { id } of games) tried.add(id);
  for (let at = 0; at < games.length; at += AT_ONCE) {
    const some = games.slice(at, at + AT_ONCE).map((game) => ({ id: game.id, title: cleanTitle(game.title), steam: game.source === "steam" ? game.externalId : null }));
    const params = new URLSearchParams({ steam: some.flatMap((g) => g.steam ?? []).join(","), titles: some.map((g) => g.title).join("\n") });
    try {
      const found = await callApi(`/api/countries?${params}`, gameCountriesSchema);
      for (const game of some) {
        const country = (game.steam && found.steam[game.steam]) ?? found.titles[game.title];
        if (country) editItem(game.id, (i) => ({ ...i, country: i.country ?? country }));
      }
    } catch {
      return;
    }
  }
}
