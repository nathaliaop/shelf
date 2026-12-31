import { z } from "zod";
import { countryCode } from "@/domain/schema";
import type { Countries } from "@/services/countries";
import { getJson } from "../http";

const value = z.object({ value: z.string() });
const answer = <T extends z.ZodRawShape>(shape: T) => z.object({ results: z.object({ bindings: z.array(z.object(shape)) }) });

async function ask<T extends z.ZodType>(query: string, schema: T): Promise<z.infer<T>> {
  const url = new URL("https://query.wikidata.org/sparql");
  url.search = new URLSearchParams({ query, format: "json" }).toString();
  // Wikidata turns away requests that do not name their program.
  return getJson("Wikidata", url, schema, { headers: { "User-Agent": "media-diary/1.0" } });
}

/** Where people are from: the latest citizenship, or the birthplace when that country is gone or not told. `find` ties ?key to ?who. */
async function peopleFrom(find: string): Promise<Map<string, Set<string>>> {
  return new Map([...(await everyoneFrom(find))].map(([key, people]) => [key, new Set(people.map((p) => p.country))]));
}
interface Person {
  country: string;
  /** In how many languages there is a page about them. */
  pages: number;
}
async function everyoneFrom(find: string): Promise<Map<string, Person[]>> {
  const { results } = await ask(
    `SELECT DISTINCT ?key ?who ?code ?from ?to ?born ?pages WHERE { ${find} OPTIONAL { ?who wikibase:sitelinks ?pages } OPTIONAL { ?who p:P27 ?s. ?s ps:P27/wdt:P297 ?code. OPTIONAL { ?s pq:P580 ?from } OPTIONAL { ?s pq:P582 ?to } } OPTIONAL { ?who wdt:P19/wdt:P17/wdt:P297 ?born } }`,
    answer({ key: value, who: value, code: value.optional(), from: value.optional(), to: value.optional(), born: value.optional(), pages: value.optional() }),
  );
  // Citizenship first, and of those the one still held.
  const rows = [...results.bindings].sort((a, b) => Number(!a.code) - Number(!b.code) || Number(!!a.to) - Number(!!b.to) || (b.from?.value ?? "").localeCompare(a.from?.value ?? ""));
  const seen = new Set<string>();
  const found = new Map<string, Person[]>();
  for (const { key, who, code, born, pages } of rows) {
    const from = countryCode.safeParse(code?.value ?? born?.value);
    const person = `${key.value} ${who.value}`;
    if (!from.success || seen.has(person)) continue;
    seen.add(person);
    found.set(key.value, [...(found.get(key.value) ?? []), { country: from.data, pages: Number(pages?.value ?? 0) }]);
  }
  return found;
}
/** Two countries for one name is two people, or a guess: better no answer. */
const sure = (found: Map<string, Set<string>>): Record<string, string> => Object.fromEntries([...found].flatMap(([key, codes]) => (codes.size === 1 ? [[key, [...codes][0]!]] : [])));

/** Of several people with one name, the one far better known than the others is who you read. */
const FAR = 4;
const famous = (people: Person[]): Person[] => {
  const [first, second] = [...people].sort((a, b) => b.pages - a.pages);
  return first && second && first.pages >= FAR * Math.max(1, second.pages) ? [first] : people;
};

/** Where an author is from. Wikidata knows authors by their Open Library id. */
export async function authorCountry(openLibraryId: string): Promise<string | null> {
  return sure(await peopleFrom(`VALUES ?key { ${JSON.stringify(openLibraryId)} } ?who wdt:P648 ?key.`))[openLibraryId] ?? null;
}
const labelsOf = (names: string[]): string => names.flatMap((name) => ["en", "pt", "mul"].map((lang) => `${JSON.stringify(name)}@${lang}`)).join(" ");
/** The same by name, for books that came from a list and not from a search. Many authors have no Open Library id there, so being a writer counts too. Any other person only answers when nobody else has that name, like an economist with one book. */
export async function authorCountries(names: string[]): Promise<Record<string, string>> {
  if (!names.length) return {};
  const named = (labels: string, more = "") => everyoneFrom(`VALUES ?name { ${labels} } ?who rdfs:label|skos:altLabel ?name; wdt:P31 wd:Q5. ${more} BIND(STR(?name) AS ?key)`);
  const writers = await named(labelsOf(names), "FILTER(EXISTS { ?who wdt:P648 [] } || EXISTS { ?who wdt:P106/wdt:P279* wd:Q36180 } || EXISTS { [] wdt:P50 ?who })");
  const left = names.filter((name) => !writers.has(name));
  const alone = left.length ? [...(await named(labelsOf(left)))].filter(([, people]) => people.length === 1) : [];
  return sure(new Map([...writers, ...alone].map(([key, people]) => [key, new Set(famous(people).map((p) => p.country))])));
}
/** Where whoever directed a movie is from, by its TMDB id. */
export async function directorCountries(tmdbId: string): Promise<string[]> {
  return [...((await peopleFrom(`VALUES ?key { ${JSON.stringify(tmdbId)} } ?film wdt:P4947 ?key; wdt:P57 ?who.`)).get(tmdbId) ?? [])];
}

/** Where games were made: what Wikidata says of the game itself, or of the studio. `find` ties ?key to ?game. */
async function madeIn(find: string): Promise<Record<string, string>> {
  const { results } = await ask(
    `SELECT DISTINCT ?key ?made ?studio WHERE { ${find} OPTIONAL { ?game wdt:P495/wdt:P297 ?made } OPTIONAL { ?game wdt:P178/wdt:P17/wdt:P297 ?studio } }`,
    answer({ key: value, made: value.optional(), studio: value.optional() }),
  );
  const found = new Map<string, Set<string>>();
  for (const { key, made, studio } of results.bindings) {
    const code = countryCode.safeParse(made?.value ?? studio?.value);
    if (code.success) found.set(key.value, (found.get(key.value) ?? new Set()).add(code.data));
  }
  return sure(found);
}

export async function gameCountries(steam: string[], titles: string[]): Promise<Pick<Countries, "steam" | "titles">> {
  const [bySteam, byTitle] = await Promise.all([
    steam.length ? madeIn(`VALUES ?key { ${steam.map((id) => JSON.stringify(id)).join(" ")} } ?game wdt:P1733 ?key.`) : {},
    // Names are kept in English, or once for every language. Only games are out on a platform.
    titles.length
      ? madeIn(`VALUES ?name { ${titles.flatMap((x) => ["en", "mul"].map((lang) => `${JSON.stringify(x)}@${lang}`)).join(" ")} } ?game rdfs:label|skos:altLabel ?name; wdt:P400 []. BIND(STR(?name) AS ?key)`)
      : {},
  ]);
  return { steam: bySteam, titles: byTitle };
}
