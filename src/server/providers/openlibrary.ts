import { z } from "zod";
import { mainTitle, normalizeTitle, opening } from "@/domain/text";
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

/** Finds edition covers across matching Open Library works (helps when OL splits a book across duplicate works or a book has no externalId). */
export async function openLibraryCoversByTitle(title: string, author: string, lang: "en" | "pt", exclude?: string): Promise<EditionCover[]> {
  const keys = (await worksCalled(title, author)).filter((k) => k !== exclude).slice(0, 2);
  if (!keys.length) return [];
  const lists = await Promise.all(keys.map((k) => editionCovers(k, lang).catch(() => [])));
  const seen = new Set<string>();
  return lists.flat().filter((c) => (seen.has(c.url) ? false : (seen.add(c.url), true))).slice(0, MOST);
}

const aboutSchema = z.object({ description: z.union([z.string(), z.object({ value: z.string() })]).nullish() });
/** The work's own words, in whatever language somebody wrote them. */
export async function bookAbout(work: string | null, title: string, author: string): Promise<string> {
  const tell = async (key: string): Promise<string> => {
    const { description } = await getJson("Open Library", `https://openlibrary.org${key}.json`, aboutSchema);
    return opening(typeof description === "string" ? description : (description?.value ?? ""));
  };
  const own = work ? await tell(work) : "";
  if (own) return own;
  // The same book is there more than once, and not every page of it has the story.
  for (const key of (await worksCalled(title, author)).filter((k) => k !== work).slice(0, PAGES)) {
    const about = await tell(key);
    if (about) return about;
  }
  return "";
}
const PAGES = 3;
const named = z.object({ title: z.string() });
const workOfSchema = z.object({ docs: z.array(named.extend({ key: z.string(), author_name: z.array(z.string()).optional(), editions: z.object({ docs: z.array(named.partial()) }).optional() })) });
/**
 * Same name and same author, or none: another book's story is worse than no story.
 * A translation goes by the name of its edition: "O Hobbit" is one of "The Hobbit".
 */
async function worksCalled(title: string, author: string): Promise<string[]> {
  const main = mainTitle(title);
  const surname = author.split(/ & |, |; /)[0]?.trim().split(" ").at(-1)?.replace(/[^\p{L}\p{N}-]/gu, "") ?? "";
  const url = new URL("https://openlibrary.org/search.json");
  const words = main.replace(/["\\]/g, " ").trim();
  url.search = new URLSearchParams({ q: `alternative_title:"${words}"${surname && ` author:"${surname}"`}`, limit: "10", fields: "key,title,author_name,editions,editions.title" }).toString();
  const { docs } = await getJson("Open Library", url, workOfSchema);
  const meant = new Set([title, main].map(normalizeTitle));
  const isIt = (name = ""): boolean => [name, mainTitle(name)].some((n) => meant.has(normalizeTitle(n)));
  const by = normalizeTitle(surname);
  return docs.filter((d) => [d.title, ...(d.editions?.docs.map((e) => e.title) ?? [])].some(isIt) && (!by || d.author_name?.some((name) => normalizeTitle(name).includes(by)))).map((d) => d.key);
}
