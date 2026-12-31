import { expect, it } from "vitest";
import { makeItem, makeRun } from "@/domain/factory";
import { gapsOf } from "@/domain/gaps";
import { opening } from "@/domain/text";
import { parseHistory } from "@/services/imports/history";

it("says what each title is missing, and nothing about one that is whole", () => {
  const whole = makeItem({ kind: "book_fiction", title: "A", coverUrl: "c", country: "BR", status: "finished", runs: [makeRun({ finishedAt: "2026-01-01" })] });
  const undated = { ...whole, id: "b", title: "B", runs: [makeRun({})] };
  const bare = { ...whole, id: "c", title: "C", coverUrl: null, country: null };
  expect(gapsOf([undated, bare, whole]).map((g) => [g.gap, ...g.items.map((i) => i.title)])).toEqual([["cover", "C"], ["date", "B"], ["country", "C"]]);
  expect(gapsOf([whole, { ...undated, status: "queued" }])).toEqual([]);
});

it("reads a code kept from a spreadsheet, past an empty one", () => {
  const [book] = parseHistory([{ name: "s.csv", text: 'Title,Author,ISBN,ISBN13\nX,Y,"=""B088KVMNL5""","="""""' }]);
  expect(book!.isbn).toBe("B088KVMNL5");
});

it("keeps only the start of a long description, whole sentences and no marks", () => {
  expect(opening("**Duna** é um [romance](http://x) de areia.\n\n----------\nAlso contained in: X")).toBe("Duna é um romance de areia.");
  const long = opening("Uma frase de tamanho comum. ".repeat(60));
  expect(long.length).toBeLessThanOrEqual(600);
  expect(long).toMatch(/comum\.$/);
});
