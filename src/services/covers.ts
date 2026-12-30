import { normalizeTitle } from "@/domain/text";
import type { MediaItem } from "@/domain/types";
import { editItem } from "@/store/shelfStore";
import { fetchDetails, searchTitles } from "./search";

const tried = new Set<string>();

/** An e-reader sends no cover. Looks each new book up once, quietly: without an answer it keeps its drawing. */
export async function findCovers(items: MediaItem[]): Promise<void> {
  for (const { id, title, creator } of items.filter((i) => i.reader && i.source === "manual" && !i.coverUrl && !tried.has(i.id))) {
    tried.add(id);
    try {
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
