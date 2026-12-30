import { expect, it } from "vitest";
import { bestBook, bookQueries } from "@/services/imports/bookMatch";
import { emptyPast } from "@/services/imports/history";
import type { SearchHit } from "@/services/search/types";

const past = (title: string, creator: string) => ({ ...emptyPast("book", title), creator });
const hit = (title: string, creator: string, cover = true, subtitle = ""): SearchHit => ({ source: "openlibrary", externalId: `${title}${cover}`, kind: "book_fiction", title, subtitle, creator, year: null, coverUrl: cover ? "c" : null });
const best = (title: string, creator: string, hits: SearchHit[]) => bestBook(past(title, creator), hits)?.externalId;

it("searches without the subtitle, however it is written", () => {
  expect(bookQueries(past("2001 - Odisseia Espacial uma Odisseia No Espaco", "Arthur C. Clarke"))).toEqual(["2001 Arthur C. Clarke", "2001 Clarke", "2001"]);
  expect(bookQueries(past("Range — Why Generalists Triumph", "David Epstein"))[0]).toBe("Range David Epstein");
  expect(bookQueries(past("Spider-Man", ""))).toEqual(["Spider-Man"]);
});
it("takes the same book by the same author, one with a cover first", () => {
  const clarke = "Arthur C. Clarke";
  expect(best("2001 - Odisseia Espacial", clarke, [hit("2001", "Michael Benson"), hit("The Lost Worlds of 2001", clarke), hit("2001", clarke, false), hit("2001: uma odisseia", clarke)])).toBe("2001: uma odisseiatrue");
  expect(best("A Lógica do Cisne Negro — o impacto", "Nassim Nicholas Taleb", [hit("A logica do cisne negro", "Nassim Nicholas Taleb", true, "The Black Swan")])).toBe("A logica do cisne negrotrue");
});
it("accepts a name inside another, but not one common word", () => {
  expect(best("Amontillado", "Edgar Allan Poe", [hit("Complete Tales", "Edgar Allan Poe"), hit("The Cask of Amontillado", "Edgar Allan Poe")])).toBe("The Cask of Amontillado" + true);
  expect(best("Puro", "Nara Vidal", [hit("Sangue puro e outros", "Nara Vidal")])).toBeUndefined();
  expect(best("Aprendendo inteligência", "Pierluigi Piazzi", [hit("Ensinando inteligência", "Pierluigi Piazzi")])).toBeUndefined();
});
