import { z } from "zod";
import { isBook, isMovie } from "@/domain/kinds";
import { countryCode } from "@/domain/schema";
import type { MediaItem } from "@/domain/types";
import { editItem } from "@/store/shelfStore";
import { STANDALONE } from "./capabilities";
import { callApi } from "./http";

const codes = z.record(z.string(), countryCode);
export const countriesSchema = z.object({ steam: codes, titles: codes, authors: codes, movies: z.record(z.string(), z.object({ was: countryCode, is: countryCode })) });
/** Countries by Steam id, by title and by author, and the movies whose country was the wrong one of several. */
export type Countries = z.infer<typeof countriesSchema>;

const AT_ONCE = 40;
/** Each movie is one more question for the server. */
const MOVIES_AT_ONCE = 20;
const tried = new Set<string>();
export const cleanTitle = (title: string): string => title.replace(/[™®©]/g, "").replace(/\s+/g, " ").trim();
const firstAuthor = (creator: string): string => creator.split(/ & |, |; /)[0]?.trim() ?? "";

const ask = (query: Record<string, string>): Promise<Countries> => callApi(`/api/countries?${new URLSearchParams(query)}`, countriesSchema);
/** Asks about them a few at a time, and stops quietly when nobody answers. */
async function inTurns<T>(all: T[], size: number, each: (some: T[]) => Promise<void>): Promise<void> {
  try {
    for (let at = 0; at < all.length; at += size) await each(all.slice(at, at + size));
  } catch {
    // Nobody answers now. The next visit asks again.
  }
}
const settle = (id: string, country: string | undefined): void => {
  if (country) editItem(id, (i) => ({ ...i, country: i.country ?? country }));
};

const CHECKED = "shelf:movie-countries";
/** Movies made by several countries used to get the first by letter. Set right once on each device, unless you chose the country yourself. */
async function mendMovies(items: MediaItem[]): Promise<void> {
  let checked: Set<string>;
  try {
    checked = new Set((localStorage.getItem(CHECKED) ?? "").split(",").filter(Boolean));
  } catch {
    return;
  }
  const movies = items.filter((i) => isMovie(i) && i.source === "tmdb" && i.externalId && i.country && !checked.has(i.externalId) && !tried.has(i.id));
  for (const { id } of movies) tried.add(id);
  await inTurns(movies, MOVIES_AT_ONCE, async (some) => {
    const found = (await ask({ movies: some.map((i) => i.externalId).join(",") })).movies;
    for (const { id, externalId } of some) {
      const right = found[externalId ?? ""];
      if (right) editItem(id, (i) => (i.country === right.was ? { ...i, country: right.is } : i));
      checked.add(externalId ?? "");
    }
    localStorage.setItem(CHECKED, [...checked].join(","));
  });
}

/** Nowhere games are searched says where they were made, and a book from a list comes without its author's country. Asks once for all that do not know, quietly. */
export async function findCountries(items: MediaItem[]): Promise<void> {
  if (STANDALONE) return;
  const lost = items.filter((i) => !i.country && !tried.has(i.id));
  const games = lost.filter((i) => i.kind === "game");
  const books = lost.filter((i) => isBook(i) && firstAuthor(i.creator));
  for (const { id } of [...games, ...books]) tried.add(id);
  await inTurns(games, AT_ONCE, async (part) => {
    const some = part.map((game) => ({ id: game.id, title: cleanTitle(game.title), steam: game.source === "steam" ? game.externalId : null }));
    const found = await ask({ steam: some.flatMap((g) => g.steam ?? []).join(","), titles: some.map((g) => g.title).join("\n") });
    for (const game of some) settle(game.id, (game.steam && found.steam[game.steam]) || found.titles[game.title]);
  });
  await inTurns(books, AT_ONCE, async (some) => {
    const found = await ask({ authors: [...new Set(some.map((i) => firstAuthor(i.creator)))].join("\n") });
    for (const book of some) settle(book.id, found.authors[firstAuthor(book.creator)]);
  });
  await mendMovies(items);
}
