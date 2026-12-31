import { expect, it } from "vitest";
import { emptyLibrary, makeItem, makeRun } from "@/domain/factory";
import { gapsOf, giveUpOn } from "@/domain/gaps";
import { datedFinish } from "@/domain/mutations";
import { mergeLibraries } from "@/domain/merge";
import { hasPending } from "@/domain/pending";
import { opening } from "@/domain/text";
import { toRows } from "@/services/sync/rows";
import { parseHistory } from "@/services/imports/history";

it("says what each title is missing, and nothing about one that is whole", () => {
  const whole = makeItem({ kind: "book_fiction", title: "A", coverUrl: "c", country: "BR", status: "finished", runs: [makeRun({ finishedAt: "2026-01-01" })] });
  const undated = { ...whole, id: "b", title: "B", runs: [makeRun({})] };
  const bare = { ...whole, id: "c", title: "C", coverUrl: null, country: null };
  expect(gapsOf([undated, bare, whole]).map((g) => [g.gap, ...g.items.map((i) => i.title)])).toEqual([["cover", "C"], ["date", "B"], ["country", "C"]]);
  expect(gapsOf([whole, { ...undated, status: "queued" }])).toEqual([]);
});

it("does not ask again about what you said nobody knows, only about the rest", () => {
  const bare = makeItem({ kind: "game", title: "A", coverUrl: "c", status: "finished" });
  const settled = giveUpOn("country")(bare);
  expect(gapsOf([settled]).map((g) => g.gap)).toEqual(["date"]);
  expect(hasPending([giveUpOn("date")(settled)])).toBe(false);
  // The other devices know it too.
  expect(toRows({ ...emptyLibrary(), items: [settled] }).media_items[0]!["metadata_json"]).toMatchObject({ unknown: ["country"] });
});

it("puts the day you remember on the time already there, and makes one when there is none", () => {
  const undated = makeItem({ kind: "book_fiction", title: "B", status: "finished", totalUnits: 90, runs: [makeRun({ progress: 90, notes: "Good" })] });
  const dated = datedFinish("2019-05-04", "2026-01-01")(undated);
  expect(dated.runs).toEqual([{ ...undated.runs[0]!, finishedAt: "2019-05-04" }]);
  expect(datedFinish("2019-05-04", "2026-01-01")({ ...undated, runs: [] }).runs).toMatchObject([{ finishedAt: "2019-05-04", progress: 90 }]);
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

it("a dot is for anything still missing, a day too, but not for the DLCs you already went through", () => {
  const whole = makeItem({ id: "a", kind: "game", title: "A", coverUrl: "c", country: "BR", status: "finished", runs: [makeRun({ finishedAt: "2026-01-02" })] });
  const dlc = (id: string, checked: boolean) => ({ id, title: id, coverUrl: null, played: false, checked, guessed: true });
  expect(hasPending([whole, { ...whole, dlcs: [dlc("1", true)] }, { ...whole, status: "queued", dlcs: [dlc("2", false)] }])).toBe(false);
  for (const lacking of [{ coverUrl: null }, { country: null }, { runs: [makeRun({})] }, { dlcs: [dlc("1", true), dlc("2", false)] }]) expect(hasPending([whole, { ...whole, ...lacking }])).toBe(true);
});

it("what nobody knows stays so when an older page saves the title without it", () => {
  const game = makeItem({ kind: "game", title: "Tunic", updatedAt: "2026-01-02T00:00:00.000Z" });
  const said = giveUpOn("country")(game);
  const shelf = (item: typeof game) => ({ ...emptyLibrary(), items: [item] });
  for (const updatedAt of [game.updatedAt, "2026-01-03T00:00:00.000Z"]) {
    const older = { ...game, updatedAt };
    expect(mergeLibraries(shelf(older), shelf(said)).items[0]!.unknown).toEqual(["country"]);
    expect(mergeLibraries(shelf(said), shelf(older)).items[0]!.unknown).toEqual(["country"]);
  }
});
