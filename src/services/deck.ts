import { addDays, today } from "@/domain/dates";
import { onSteam } from "@/domain/progress";
import { deckReportSchema } from "@/domain/schema";
import type { MediaItem } from "@/domain/types";
import { editItem } from "@/store/shelfStore";
import { STANDALONE } from "./capabilities";
import { callApi } from "./http";
import { cleanTitle } from "./countries";

const answer = deckReportSchema.omit({ at: true });
const tried = new Set<string>();
/** Games get patched and tested again. */
const GOOD_FOR_DAYS = 30;

/** Asks how each Steam game you have not finished runs on a Steam Deck, quietly. */
export async function findDeckReports(items: MediaItem[]): Promise<void> {
  if (STANDALONE) return;
  const now = today();
  const old = addDays(now, -GOOD_FOR_DAYS);
  for (const game of items.filter((i) => onSteam(i) && i.status !== "finished" && (i.deck?.at ?? "") <= old && !tried.has(i.id))) {
    tried.add(game.id);
    const params = new URLSearchParams({ title: cleanTitle(game.title).slice(0, 200) });
    if (game.source === "steam" && game.externalId) params.set("steam", game.externalId);
    try {
      const found = await callApi(`/api/deck?${params}`, answer);
      editItem(game.id, (i) => ({ ...i, deck: { ...found, at: now } }));
    } catch {
      return;
    }
  }
}
