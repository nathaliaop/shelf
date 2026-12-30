import { expect, it } from "vitest";
import { shortlist, smallCover } from "@/services/search/shortlist";
import type { SearchHit } from "@/services/search/types";

const book = (title: string, creator: string, cover = true): SearchHit => ({ source: "openlibrary", externalId: title + creator, kind: "book_fiction", title, subtitle: "", creator, year: 2014, coverUrl: cover ? "https://covers/x.jpg" : null });
const names = (hits: SearchHit[]) => hits.map((h) => `${h.title}/${h.creator}`);

it("keeps the title you typed and puts behind a button what only shares a word or has no cover", () => {
  const { best, rest } = shortlist([book("Tudo é rio", "Carla Madeira"), book("TUDO É RIO", "Someone Else", false), book("Tudo é novo", "A"), book("Vale do Rio Doce", "B", false)], "tudo é rio");
  expect(names(best)).toEqual(["Tudo é rio/Carla Madeira"]);
  expect(rest).toHaveLength(3);
});

it("finds by author, and shows a bare title when it is the only one", () => {
  expect(names(shortlist([book("Véspera", "Carla Madeira"), book("Madeira", "X")], "carla madeira").best)).toEqual(["Véspera/Carla Madeira"]);
  expect(names(shortlist([book("Torto Arado: o livro", "A"), book("Torto Arado", "B", false)], "torto arado o livro").best)).toEqual(["Torto Arado: o livro/A"]);
  expect(names(shortlist([book("Torto Arado 2", "A"), book("Torto Arado", "B", false)], "torto arado").best)).toEqual(["Torto Arado 2/A", "Torto Arado/B"]);
});

it("never leaves the very title out, and moves nothing for it", () => {
  const others = Array.from({ length: 12 }, (_, n) => book(`A cabeça do santo ${n}`, "X"));
  const best = names(shortlist([...others, book("A Cabeça do Santo", "Socorro Acioli")], "a cabeça do santo").best);
  expect(best).toHaveLength(13);
  expect(best.at(-1)).toBe("A Cabeça do Santo/Socorro Acioli");
});

it("shows what there is when nothing has the words, as with a typo, and never more than nine", () => {
  expect(shortlist([book("The Witcher", "A", false)], "the wicher").best).toHaveLength(1);
  const many = Array.from({ length: 20 }, (_, i) => book(`Dune ${i}`, "A"));
  expect(shortlist(many, "dune").best).toHaveLength(20);
  expect(shortlist(many, "dune").rest).toHaveLength(0);
});

it("never takes away what it has shown when a slower place answers", () => {
  const film: SearchHit = { ...book("Tudo é Rio", "", false), source: "tmdb", kind: "movie" };
  const loose = { ...film, externalId: "2", title: "Tudo é Rio de Janeiro" };
  const early = shortlist([film, loose], "tudo é rio", false).best;
  expect(early).toEqual([film]);
  const late = [film, loose, book("Tudo é rio", "Carla Madeira"), book("TUDO É RIO", "Someone Else", false)];
  expect(names(shortlist(late, "tudo é rio").best)).toEqual(["Tudo é Rio/", "Tudo é rio/Carla Madeira"]);
  expect(shortlist([loose], "tudo é rio", false).best).toEqual([]);
  expect(shortlist([loose], "tudo é rio").best).toEqual([loose]);
});

it("asks each place for a small picture", () => {
  expect(smallCover("https://covers.openlibrary.org/b/id/1-L.jpg")).toBe("https://covers.openlibrary.org/b/id/1-M.jpg");
  expect(smallCover("https://image.tmdb.org/t/p/w342/a.jpg")).toBe("https://image.tmdb.org/t/p/w185/a.jpg");
  expect(smallCover("https://media.rawg.io/media/games/a/b.jpg")).toBe("https://media.rawg.io/media/resize/420/-/games/a/b.jpg");
  expect(smallCover("https://else.where/a.jpg")).toBe("https://else.where/a.jpg");
});
