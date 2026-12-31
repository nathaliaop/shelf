import { normalizeTitle } from "@/domain/text";
import type { MediaItem } from "@/domain/types";
import { editItem } from "@/store/shelfStore";
import { fetchDetails, searchTitles } from "./search";

const tried = new Set<string>();
const UNKNOWN_SWITCH = /^(?:Switch game|Jogo de Switch) [0-9A-F]{16}$/i;

/** An e-reader or Switch console sends no cover. Looks each new title up once, quietly: without an answer it keeps its drawing. */
export async function findCovers(items: MediaItem[]): Promise<void> {
  for (const { id, title, creator, source } of items.filter(
    (i) => !i.coverUrl && !tried.has(i.id) && ((i.reader && i.source === "manual") || (i.source === "nx" && !UNKNOWN_SWITCH.test(i.title))),
  )) {
    tried.add(id);
    try {
      if (source === "nx") {
        const clean = title.replace(/[™®©]/g, "").replace(/\s+/g, " ").trim();
        const hits = await searchTitles(clean.slice(0, 120), "games");
        const norm = normalizeTitle(clean);
        const hit =
          hits.find((h) => [h.title, h.subtitle].some((n) => normalizeTitle(n) === norm)) ??
          hits.find((h) => [h.title, h.subtitle].some((n) => normalizeTitle(n.split(":")[0] ?? "") === normalizeTitle(clean.split(":")[0] ?? ""))) ??
          hits[0];
        if (!hit?.coverUrl) continue;
        const details = await fetchDetails(hit).catch(() => null);
        editItem(id, (i) => ({
          ...i,
          coverUrl: i.coverUrl ?? hit.coverUrl,
          year: i.year ?? hit.year,
          creator: i.creator || hit.creator || details?.creator || "",
          country: i.country ?? details?.country ?? null,
        }));
        continue;
      }
      const name = title.split(":")[0] ?? title;
      const hits = await searchTitles(`${name} ${creator.split(" & ")[0] ?? ""}`.trim().slice(0, 120), "books");
      const hit = hits.find((h) => [h.title, h.subtitle].some((n) => normalizeTitle(n.split(":")[0] ?? "") === normalizeTitle(name)));
      if (!hit) continue;
      const details = await fetchDetails(hit).catch(() => null);
      editItem(id, (i) => ({
        ...i,
        source: hit.source,
        externalId: hit.externalId,
        coverUrl: i.coverUrl ?? hit.coverUrl,
        year: i.year ?? hit.year,
        country: i.country ?? details?.country ?? null,
      }));
    } catch {
      return;
    }
  }
}
