import { z } from "zod";
import { mainTitle, normalizeTitle, opening } from "@/domain/text";
import { almostHas } from "@/domain/typos";
import type { Locale } from "@/i18n";

const schema = z.object({ query: z.object({ pages: z.array(z.object({ title: z.string(), index: z.number(), extract: z.string().default("") })) }).optional() });
type Page = { title: string; extract: string };
export interface Sought {
  kind: "book" | "game";
  title: string;
  author: string;
}

const SPEAKS = {
  book: /\b(livro|romance|novela|obra|mang[áa]|contos?|colet[âa]nea|fic[çc][ãa]o|book|novel|novella|stories|memoir)\b/i,
  game: /\b(jogo|jogos|game|games)\b/i,
};
/** "… é um filme", "is a 2014 film": the article of another thing with the same name. */
const SCREEN = /^[^.]{0,120}?(?<!\p{L})(é|foi|is|was)(?!\p{L}) [^.]{0,40}?(?<!\p{L})(filme|s[ée]rie|telenovela|minissérie|film|series|[áa]lbum|song|can[çc][ãa]o)(?!\p{L})/iu;

/** The start of the article about this very title, or nothing: the story of another is worse than none. */
export function articleFor(pages: Page[], { kind, title, author }: Sought): string {
  const surname = normalizeTitle(author.split(/ & |, |; /)[0]?.split(" ").at(-1) ?? "");
  // A game keeps what comes after the colon: "Animal Crossing" is not "Animal Crossing: New Horizons".
  const meant = (kind === "book" ? [title, mainTitle(title)] : [title]).map(normalizeTitle);
  const page = pages.find(({ title: name, extract }) => {
    const first = extract.slice(0, 500);
    if (!meant.includes(normalizeTitle(name.replace(/\s*\([^)]*\)$/, ""))) || !SPEAKS[kind].test(first)) return false;
    return kind === "game" || (!SCREEN.test(first) && (!surname || normalizeTitle(extract).includes(surname)));
  });
  return page ? opening(page.extract) : "";
}

/** Asked straight from the browser: Wikipedia welcomes readers, and turns away servers that many share. */
export async function askWikipedia(sought: Sought, lang: Locale): Promise<string> {
  const url = new URL(`https://${lang}.wikipedia.org/w/api.php`);
  const more = sought.kind === "book" ? sought.author : lang === "pt" ? "jogo eletrônico" : "video game";
  url.search = new URLSearchParams({ action: "query", format: "json", formatversion: "2", origin: "*", generator: "search", gsrsearch: `${sought.kind === "book" ? mainTitle(sought.title) : sought.title} ${more}`, gsrlimit: "6", prop: "extracts", exintro: "1", explaintext: "1", exlimit: "6" }).toString();
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) return "";
  const pages = schema.parse(await response.json()).query?.pages ?? [];
  return articleFor(pages.sort((a, b) => a.index - b.index), sought);
}

/** The name of the closest article, without what tells namesakes apart. */
export const spelledRight = (names: string[], typed: string): string | null =>
  names.map((name) => name.replace(/\s*\([^)]*\)$/, "")).find((name) => almostHas(name, typed) && normalizeTitle(name) !== normalizeTitle(typed)) ?? null;

const suggestions = z.tuple([z.string(), z.array(z.string())]).rest(z.unknown());
const PATIENCE = 3000;
/** What somebody meant to type, when no catalogue knows it as it was written. The whole world is there, mistakes and all. */
export async function askSpelling(typed: string): Promise<string | null> {
  const ask = async (lang: Locale): Promise<string[]> => {
    const url = new URL(`https://${lang}.wikipedia.org/w/api.php`);
    url.search = new URLSearchParams({ action: "opensearch", format: "json", origin: "*", profile: "fuzzy", limit: "8", search: typed }).toString();
    const response = await fetch(url, { signal: AbortSignal.timeout(PATIENCE) });
    return response.ok ? suggestions.parse(await response.json())[1] : [];
  };
  const answers = await Promise.all((["en", "pt"] as const).map((lang) => ask(lang).catch(() => [])));
  return spelledRight(answers.flat(), typed);
}
