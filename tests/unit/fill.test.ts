import { parseOwned } from "@/services/imports/steamOwned";
import { expect, it } from "vitest";
import { makeItem, makeRun } from "@/domain/factory";
import { fillIn, parseFill, tidyNames } from "@/services/imports/fill";

const file = (text: string) => ({ name: "gaps.csv", text });

it("fills in only what is missing, on titles that are already here", () => {
  const fills = parseFill(file('title,country,cover\nMoonlight Bakery™,br,https://a.b/c.jpg\n"Dom Casmurro (Coleção Clássicos)",PT,https://a.b/d.jpg\nNobody has this,JP,\n'))!;
  const game = makeItem({ kind: "game", title: "Moonlight Bakery" });
  const book = makeItem({ kind: "book_fiction", title: "Dom Casmurro", country: "BR", coverUrl: "https://mine/x.jpg" });
  expect(fillIn([game, book], fills)).toEqual([{ ...game, country: "BR", coverUrl: "https://a.b/c.jpg" }]);
});

it("gives a day to what ended nobody knows when, and to nothing else", () => {
  const fills = parseFill(file("title,country,finished\nOne,,24/11/2015\nTwo,BR,24/11/2015\nThree,,24/11/2015\n"))!;
  const book = (title: string, more = {}) => makeItem({ kind: "book_fiction", title, status: "finished", runs: [makeRun({})], ...more });
  const items = [book("One"), book("Two", { runs: [makeRun({ finishedAt: "2020-01-01" })] }), book("Three", { status: "queued", runs: [] })];
  expect(fillIn(items, fills).map((i) => [i.title, i.country, i.runs.at(-1)?.finishedAt])).toEqual([["One", null, "2015-11-24"], ["Two", "BR", "2020-01-01"]]);
});

it("leaves every other file to those who read it", () => {
  expect(parseFill(file("Title,Author,Country\nA,B,BR"))).toBeNull();
  expect(parseFill(file("title\nA"))).toBeNull();
  expect(parseFill(file(""))).toBeNull();
});

it("cleans the name of books brought in before, but never makes two of the same", () => {
  const odd = makeItem({ kind: "book_fiction", title: "Alice \\u0026 o Espelho (Clássicos Zahar)" });
  expect(tidyNames([odd])).toEqual([{ ...odd, title: "Alice & o Espelho" }]);
  expect(tidyNames([odd, makeItem({ kind: "book_fiction", title: "Alice & o Espelho" })])).toEqual([]);
  expect(tidyNames([makeItem({ kind: "game", title: "Game (Coleção X)" })])).toEqual([]);
});

it("reads Steam's page of what you have however the browser saved it", () => {
  const page = '{"rgWishlist":[],"rgOwnedApps":[10,20]}';
  expect([page, `<html><body><pre>${page}</pre></body></html>`].map(parseOwned)).toEqual([["10", "20"], ["10", "20"]]);
  expect(parseOwned("title,country\nX,BR")).toBeNull();
});
