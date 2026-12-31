import { z } from "zod";
import { normalizeTitle, opening } from "@/domain/text";
import type { Locale } from "@/i18n";

const schema = z.object({ query: z.object({ pages: z.array(z.object({ title: z.string(), index: z.number(), extract: z.string().default("") })) }).optional() });
type Page = { title: string; extract: string };
export interface Sought {
  kind: "book" | "game";
  title: string;
  author: string;
}

const SPEAKS = {
  book: /\b(livro|romance|novela|obra|contos?|colet[âa]nea|fic[çc][ãa]o|book|novel|novella|stories|memoir)\b/i,
  game: /\b(jogo|jogos|game|games)\b/i,
};
/** "… é um filme", "is a 2014 film": the article of another thing with the same name. */
const SCREEN = /^[^.]{0,120}?(?<!\p{L})(é|foi|is|was)(?!\p{L}) [^.]{0,40}?(?<!\p{L})(filme|s[ée]rie|telenovela|minissérie|film|series|[áa]lbum|song|can[çc][ãa]o)(?!\p{L})/iu;

/** The start of the article about this very title, or nothing: the story of another is worse than none. */
export function articleFor(pages: Page[], { kind, title, author }: Sought): string {
  const surname = normalizeTitle(author.split(/ & |, |; /)[0]?.split(" ").at(-1) ?? "");
  const page = pages.find(({ title: name, extract }) => {
    const first = extract.slice(0, 500);
    if (normalizeTitle(name.replace(/\s*\([^)]*\)$/, "")) !== normalizeTitle(title) || !SPEAKS[kind].test(first)) return false;
    return kind === "game" || (!SCREEN.test(first) && (!surname || normalizeTitle(extract).includes(surname)));
  });
  return page ? opening(page.extract) : "";
}

/** Asked straight from the browser: Wikipedia welcomes readers, and turns away servers that many share. */
export async function askWikipedia(sought: Sought, lang: Locale): Promise<string> {
  const url = new URL(`https://${lang}.wikipedia.org/w/api.php`);
  const more = sought.kind === "book" ? sought.author : lang === "pt" ? "jogo eletrônico" : "video game";
  url.search = new URLSearchParams({ action: "query", format: "json", formatversion: "2", origin: "*", generator: "search", gsrsearch: `${sought.title} ${more}`, gsrlimit: "6", prop: "extracts", exintro: "1", explaintext: "1", exlimit: "6" }).toString();
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) return "";
  const pages = schema.parse(await response.json()).query?.pages ?? [];
  return articleFor(pages.sort((a, b) => a.index - b.index), sought);
}
