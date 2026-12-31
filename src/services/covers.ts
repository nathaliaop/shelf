import { mainTitle, normalizeTitle } from "@/domain/text";
import { isBook } from "@/domain/kinds";
import type { MediaItem } from "@/domain/types";
import { editItem } from "@/store/shelfStore";
import { editionCovers } from "./editionCovers";
import { fetchDetails, searchTitles } from "./search";

const tried = new Set<string>();
const UNKNOWN_SWITCH = /^(?:Switch game|Jogo de Switch) [0-9A-F]{16}$/i;

/** An e-reader or Switch console sends no cover. Looks each new title up once, quietly: without an answer it keeps its drawing. */
export async function findCovers(items: MediaItem[]): Promise<void> {
  for (const item of items.filter(
    (i) => !i.coverUrl && !tried.has(i.id) && ((i.reader && isBook(i)) || (i.source === "nx" && !UNKNOWN_SWITCH.test(i.title))),
  )) {
    const { id, title, creator, source } = item;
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
      const name = mainTitle(title);
      const author = creator.split(/ & |, |; /)[0]?.trim() ?? "";
      const hits = await searchTitles(`${name} ${author}`.trim().slice(0, 120), "books").catch(() => []);
      const hit = hits.find((h) => [h.title, h.subtitle].some((n) => normalizeTitle(mainTitle(n)) === normalizeTitle(name)));
      const fallbackCover = hit?.coverUrl ? null : (await editionCovers({ externalId: hit?.externalId ?? item.externalId, title, creator }).catch(() => []))[0]?.url ?? null;
      const coverUrl = hit?.coverUrl ?? fallbackCover;
      if (!hit && !coverUrl) continue;
      const details = hit ? await fetchDetails(hit).catch(() => null) : null;
      editItem(id, (i) => ({
        ...i,
        ...(hit && i.source === "manual" ? { source: hit.source, externalId: hit.externalId } : {}),
        coverUrl: i.coverUrl ?? coverUrl,
        year: i.year ?? hit?.year ?? null,
        country: i.country ?? details?.country ?? null,
      }));
    } catch {
      continue;
    }
  }
}
