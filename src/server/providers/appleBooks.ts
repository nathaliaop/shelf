import { z } from "zod";
import { mainTitle, normalizeTitle } from "@/domain/text";
import type { EditionCover } from "@/services/editionCovers";
import { getJson } from "../http";

const schema = z.object({
  results: z
    .array(
      z.object({
        trackName: z.string().optional(),
        artistName: z.string().optional(),
        artworkUrl100: z.string().optional(),
        releaseDate: z.string().optional(),
      }),
    )
    .default([]),
});

const hiRes = (url: string): string => url.replace(/\/\d+x\d+bb\.(jpg|png|webp)$/i, "/600x600bb.jpg");
const surname = (author: string): string => normalizeTitle(author.split(/ & |, |; /)[0]?.trim().split(/\s+/).at(-1) ?? "");

async function searchStore(term: string, country: "BR" | "US"): Promise<z.infer<typeof schema>["results"]> {
  const url = new URL("https://itunes.apple.com/search");
  url.search = new URLSearchParams({ term: term.slice(0, 120), media: "ebook", limit: "8", country }).toString();
  return (await getJson("Apple Books", url, schema).catch(() => ({ results: [] }))).results;
}

/** Clean, flat edition covers from Apple Books (Brazil + US when browsing in Portuguese). */
export async function appleBookCovers(title: string, author: string, lang: "en" | "pt"): Promise<EditionCover[]> {
  const main = mainTitle(title);
  if (!main) return [];
  const by = surname(author);
  const term = by ? `${main} ${by}` : main;
  const stores: ("BR" | "US")[] = lang === "pt" ? ["BR", "US"] : ["US"];
  const lists = await Promise.all(stores.map((country) => searchStore(term, country)));
  const wanted = new Set([normalizeTitle(title), normalizeTitle(main)].filter(Boolean));
  const seen = new Set<string>();
  const covers: EditionCover[] = [];
  for (const [storeIdx, rows] of lists.entries()) {
    const label = stores[storeIdx] === "BR" ? "Apple Books BR" : "Apple Books";
    for (const row of rows) {
      if (!row.artworkUrl100 || !row.trackName) continue;
      if (by && row.artistName && !normalizeTitle(row.artistName).includes(by)) continue;
      const candidate = normalizeTitle(row.trackName);
      const candidateMain = normalizeTitle(mainTitle(row.trackName));
      const matches = wanted.has(candidate) || wanted.has(candidateMain) || [...wanted].some((w) => w.length > 4 && (candidate.includes(w) || w.includes(candidateMain)));
      if (!matches) continue;
      const url = hiRes(row.artworkUrl100);
      if (seen.has(url)) continue;
      seen.add(url);
      covers.push({
        url,
        title: row.trackName,
        edition: label,
        year: Number(row.releaseDate?.slice(0, 4)) || null,
      });
    }
  }
  return covers;
}
