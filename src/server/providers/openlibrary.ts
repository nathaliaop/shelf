import { z } from "zod";
import { normalizeTitle, opening } from "@/domain/text";
import type { EditionCover } from "@/services/editionCovers";
import type { Details, SearchHit } from "@/services/search/types";
import { getJson } from "../http";
import { authorCountry } from "./wikidata";

const schema = z.object({
  docs: z.array(
    z.object({
      key: z.string(),
      title: z.string(),
      author_name: z.array(z.string()).optional(),
      first_publish_year: z.number().optional(),
      cover_i: z.number().optional(),
      number_of_pages_median: z.number().optional(),
      subject: z.array(z.string()).optional(),
      readinglog_count: z.number().optional(),
      /** The one edition that fits the words and the language best. */
      editions: z.object({ docs: z.array(z.object({ title: z.string().optional(), cover_i: z.number().optional() })) }).optional(),
    }),
  ),
});

/** On the lists of this many readers. */
const WELL_KNOWN = 100;
const coverUrl = (id: number): string => `https://covers.openlibrary.org/b/id/${id}-L.jpg`;

/** A first guess at the shelf; the Add form lets you change it. */
function guessKind(subjects: string[]): SearchHit["kind"] {
  const text = subjects.slice(0, 40).join(" ").toLowerCase();
  if (/computer|programming|software|database|engineering/.test(text)) return "book_technical";
  const madeUp = /fiction|novel|fantasy|stories/.test(text.replace(/non-?fiction/g, ""));
  if (!madeUp && /self-help|self-actuali|personal finance|\bsuccess|time management|\bhabit|leadership|investments|motivation|conduct of life|auto-?ajuda|finanças pessoais/.test(text)) return "book_growth";
  return madeUp || !text ? "book_fiction" : "book_nonfiction";
}

/** Named and covered as in your language, when it came out in it: "O Nome do Vento", with the other name kept underneath. */
export async function searchOpenLibrary(query: string, lang: "en" | "pt"): Promise<SearchHit[]> {
  const url = new URL("https://openlibrary.org/search.json");
  url.search = new URLSearchParams({ q: query, limit: "12", lang, fields: "key,title,author_name,first_publish_year,cover_i,number_of_pages_median,subject,readinglog_count,editions,editions.title,editions.cover_i" }).toString();
  const { docs } = await getJson("Open Library", url, schema);
  return docs.map((d) => {
    const edition = d.editions?.docs[0];
    const translated = edition?.title && normalizeTitle(edition.title) !== normalizeTitle(d.title) ? edition.title : null;
    const cover = edition?.cover_i ?? d.cover_i;
    return {
      source: "openlibrary",
      externalId: d.key,
      kind: guessKind(d.subject ?? []),
      title: translated ?? d.title,
      subtitle: translated ? d.title : "",
      creator: d.author_name?.slice(0, 2).join(" & ") ?? "",
      year: d.first_publish_year ?? null,
      coverUrl: cover ? coverUrl(cover) : null,
      wellKnown: (d.readinglog_count ?? 0) >= WELL_KNOWN,
      totalUnits: d.number_of_pages_median ? Math.round(d.number_of_pages_median) : null,
    };
  });
}

const workSchema = z.object({ authors: z.array(z.object({ author: z.object({ key: z.string().regex(/^\/authors\/OL\d+A$/) }) })).default([]) });
/** Search already brought the rest. The country is a nicety, so a book is never held up by it. */
export async function openLibraryDetails(work: string): Promise<Details> {
  const { authors } = await getJson("Open Library", `https://openlibrary.org${work}.json`, workSchema);
  const first = authors[0]?.author.key;
  return { country: first ? await authorCountry(first.replace("/authors/", "")).catch(() => null) : null, episodes: [] };
}

const editionsSchema = z.object({
  entries: z.array(
    z.object({
      title: z.string().optional(),
      covers: z.array(z.number().nullable()).optional(),
      languages: z.array(z.object({ key: z.string() })).optional(),
      edition_name: z.string().optional(),
      publish_date: z.string().optional(),
    }),
  ),
});
const LANGUAGES = { en: "/languages/eng", pt: "/languages/por" };
const SPECIAL = /illustrat|ilustrad|anniversary|anivers|deluxe|luxo|special|especial|collector|colecionador/i;
const MOST = 40;

/** One cover for each edition: yours in language first, then English, and special ones ahead of their neighbours. */
export async function editionCovers(work: string, lang: "en" | "pt"): Promise<EditionCover[]> {
  const { entries } = await getJson("Open Library", `https://openlibrary.org${work}/editions.json?limit=200`, editionsSchema);
  const found = new Map<number, EditionCover & { rank: number }>();
  for (const e of entries) {
    const id = e.covers?.find((c) => c !== null && c > 0);
    if (!id || found.has(id)) continue;
    const spoken = e.languages?.map((l) => l.key) ?? [];
    const rank = (spoken.includes(LANGUAGES[lang]) ? 0 : spoken.includes(LANGUAGES.en) ? 2 : 4) + (SPECIAL.test(e.edition_name ?? "") ? 0 : 1);
    found.set(id, { url: coverUrl(id), title: e.title ?? "", edition: e.edition_name ?? "", year: Number(e.publish_date?.match(/\b(1[5-9]|20)\d\d\b/)?.[0]) || null, rank });
  }
  return [...found.values()]
    .sort((a, b) => a.rank - b.rank || (b.year ?? 0) - (a.year ?? 0))
    .slice(0, MOST)
    .map(({ url, title, edition, year }) => ({ url, title, edition, year }));
}

const aboutSchema = z.object({ description: z.union([z.string(), z.object({ value: z.string() })]).nullish() });
/** The work's own words, in whatever language somebody wrote them. */
export async function bookAbout(work: string | null, title: string, author: string): Promise<string> {
  const same = work ?? (await searchOpenLibraryWork(title, author));
  if (!same) return "";
  const { description } = await getJson("Open Library", `https://openlibrary.org${same}.json`, aboutSchema);
  return opening(typeof description === "string" ? description : (description?.value ?? ""));
}
const workOfSchema = z.object({ docs: z.array(z.object({ key: z.string(), title: z.string(), author_name: z.array(z.string()).optional() })) });
/** Same name and same author, or none: another book's story is worse than no story. */
async function searchOpenLibraryWork(title: string, author: string): Promise<string | null> {
  const url = new URL("https://openlibrary.org/search.json");
  url.search = new URLSearchParams({ q: `${title} ${author}`.trim(), limit: "5", fields: "key,title,author_name" }).toString();
  const { docs } = await getJson("Open Library", url, workOfSchema);
  const surname = normalizeTitle(author.split(/ & |, |; /)[0]?.split(" ").at(-1) ?? "");
  return docs.find((d) => normalizeTitle(d.title) === normalizeTitle(title) && (!surname || d.author_name?.some((name) => normalizeTitle(name).includes(surname))))?.key ?? null;
}
