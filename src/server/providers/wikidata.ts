import { z } from "zod";
import { countryCode } from "@/domain/schema";
import type { GameCountries } from "@/services/countries";
import { getJson } from "../http";

const value = z.object({ value: z.string() });
const answer = <T extends z.ZodRawShape>(shape: T) => z.object({ results: z.object({ bindings: z.array(z.object(shape)) }) });

async function ask<T extends z.ZodType>(query: string, schema: T): Promise<z.infer<T>> {
  const url = new URL("https://query.wikidata.org/sparql");
  url.search = new URLSearchParams({ query, format: "json" }).toString();
  // Wikidata turns away requests that do not name their program.
  return getJson("Wikidata", url, schema, { headers: { "User-Agent": "media-diary/1.0" } });
}

/** Where an author is from. Wikidata knows authors by their Open Library id. */
export async function authorCountry(openLibraryId: string): Promise<string | null> {
  const { results } = await ask(
    `SELECT ?code ?from ?to WHERE { ?author wdt:P648 ${JSON.stringify(openLibraryId)}; p:P27 ?s. ?s ps:P27/wdt:P297 ?code. OPTIONAL { ?s pq:P580 ?from } OPTIONAL { ?s pq:P582 ?to } }`,
    answer({ code: value, from: value.optional(), to: value.optional() }),
  );
  // Someone who changed citizenship counts for the latest one.
  const latest = [...results.bindings].sort((a, b) => Number(!!a.to) - Number(!!b.to) || (b.from?.value ?? "").localeCompare(a.from?.value ?? ""));
  return latest[0]?.code.value ?? null;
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
  // Made in two countries, or two games of the same name: better no answer than a guess.
  return Object.fromEntries([...found].flatMap(([key, codes]) => (codes.size === 1 ? [[key, [...codes][0]!]] : [])));
}

export async function gameCountries(steam: string[], titles: string[]): Promise<GameCountries> {
  const [bySteam, byTitle] = await Promise.all([
    steam.length ? madeIn(`VALUES ?key { ${steam.map((id) => JSON.stringify(id)).join(" ")} } ?game wdt:P1733 ?key.`) : {},
    // Names are kept in English, or once for every language. Only games are out on a platform.
    titles.length
      ? madeIn(`VALUES ?name { ${titles.flatMap((x) => ["en", "mul"].map((lang) => `${JSON.stringify(x)}@${lang}`)).join(" ")} } ?game rdfs:label|skos:altLabel ?name; wdt:P400 []. BIND(STR(?name) AS ?key)`)
      : {},
  ]);
  return { steam: bySteam, titles: byTitle };
}
