import { expect, it } from "vitest";
import { checkDlcs, dlcName, dlcsChecked, dlcsToCheck, dropDlc, guessDlcs, keepDlc, needsGuess, otherDlcs, toggleDlc } from "@/domain/dlc";
import { emptyLibrary, makeItem, makeRun } from "@/domain/factory";
import { mergeLibraries } from "@/domain/merge";
import { toRows } from "@/services/sync/rows";

const magic = { id: "1", title: "Magic", coverUrl: null };
const west = { id: "2", title: "Wild West", coverUrl: null };

it("leaves out of a DLC's name what the page already says", () => {
  expect(dlcName("Escape Simulator: Magic DLC", "Escape Simulator")).toBe("Magic");
  expect(dlcName("ELDEN RING™ Shadow of the Erdtree", "Elden Ring")).toBe("Shadow of the Erdtree");
  expect(dlcName("Blood and Wine", "The Witcher 3")).toBe("Blood and Wine");
  expect(dlcName("Portals of Old", "Portal")).toBe("Portals of Old");
  expect(dlcName("Escape Simulator DLC", "Escape Simulator")).toBe("Escape Simulator DLC");
});

it("keeps the ones that are yours, once each, and which you played", () => {
  const game = [keepDlc(magic), keepDlc(magic), keepDlc(west), toggleDlc("1")].reduce((g, edit) => edit(g), makeItem({ kind: "game", title: "x", status: "active" }));
  expect(game.dlcs).toEqual([{ ...magic, played: true, checked: true, guessed: true }, { ...west, played: false, checked: false, guessed: true }]);
  expect(otherDlcs([magic, west, { ...west, id: "3" }], game.dlcs).map((d) => d.id)).toEqual(["3"]);
  // They travel to the other devices too.
  expect(toRows({ ...emptyLibrary(), items: [game] }).media_items[0]!["metadata_json"]).toMatchObject({ dlcs: game.dlcs });
  expect(dropDlc("1")(game).dlcs.map((d) => d.id)).toEqual(["2"]);
});

it("asks about each DLC once: a game leaves the list when you say so, and comes back with a new one", () => {
  const mine = keepDlc(magic)(makeItem({ kind: "game", title: "b", status: "finished" }));
  const other = keepDlc(west)(makeItem({ kind: "game", title: "a", status: "active" }));
  const never = keepDlc(west)(makeItem({ kind: "game", title: "c", status: "queued" }));
  expect(dlcsToCheck([mine, never, other]).map((i) => i.title)).toEqual(["a", "b"]);
  const done = checkDlcs(mine);
  expect(dlcsToCheck([done])).toEqual([]);
  expect(dlcsToCheck([keepDlc(west)(done)])).toHaveLength(1);
  // Still in the list while you go through it.
  expect(dlcsToCheck([done], [done.id])).toEqual([done]);
  // Then apart, to put a wrong tick right.
  expect([dlcsChecked([done, other, never]), dlcsChecked([done], [done.id])]).toEqual([[done], []]);
});

it("ticks the DLCs of a game you really played, and leaves the rest for you", () => {
  const ticks = (status: "active" | "queued" | "finished" | "dropped", timeMins: number) =>
    keepDlc(west)(keepDlc(magic)(makeItem({ kind: "game", title: "x", status, runs: [makeRun({ timeMins })] }))).dlcs.map((d) => d.played);
  expect(ticks("finished", 0)).toEqual([true, true]);
  expect(ticks("active", 300)).toEqual([true, true]);
  expect(ticks("dropped", 300)).toEqual([true, true]);
  expect(ticks("active", 30)).toEqual([false, false]);
  expect(ticks("queued", 300)).toEqual([false, false]);
});

it("guesses once: a tick you take off stays off, and one bought after you went through them comes unticked", () => {
  const game = keepDlc(magic)(makeItem({ kind: "game", title: "x", status: "finished" }));
  const off = toggleDlc("1")(game);
  expect(needsGuess(off)).toBe(false);
  expect(guessDlcs(off)).toBe(off);
  expect(keepDlc(west)(checkDlcs(game)).dlcs.map((d) => d.played)).toEqual([true, false]);
});

it("ticks the ones that were here before too, unless you had begun to tick by hand", () => {
  const old = (played: boolean[]) => makeItem({ kind: "game", title: "x", status: "finished", dlcs: [magic, west].map((d, i) => ({ ...d, played: played[i]!, checked: false, guessed: false })) });
  expect(guessDlcs(old([false, false])).dlcs.map((d) => d.played)).toEqual([true, true]);
  expect(guessDlcs(old([true, false])).dlcs.map((d) => d.played)).toEqual([true, false]);
});

it("a tick alone stands too, before the end of the list is tapped", () => {
  const game = keepDlc(west)(keepDlc(magic)(makeItem({ kind: "game", title: "x", status: "active", updatedAt: "2026-01-01T00:00:00.000Z" })));
  const said = { ...toggleDlc("1")(game), updatedAt: "2026-01-02T00:00:00.000Z" };
  const late = { ...game, updatedAt: "2026-01-03T00:00:00.000Z" };
  const merged = mergeLibraries({ ...emptyLibrary(), items: [late] }, { ...emptyLibrary(), items: [said] }).items[0]!;
  expect(merged.dlcs.map((d) => d.played)).toEqual([true, false]);
  expect(dlcsToCheck([merged])).toHaveLength(1);
});

it("what you said of a DLC stands when another device saves its old copy of the game later", () => {
  const game = keepDlc(magic)(makeItem({ kind: "game", title: "x", status: "active", updatedAt: "2026-01-01T00:00:00.000Z" }));
  const said = { ...checkDlcs(toggleDlc("1")(game)), updatedAt: "2026-01-02T00:00:00.000Z" };
  const late = { ...game, favorite: true, updatedAt: "2026-01-03T00:00:00.000Z" };
  const merged = mergeLibraries({ ...emptyLibrary(), items: [late] }, { ...emptyLibrary(), items: [said] }).items[0]!;
  expect(merged).toMatchObject({ favorite: true, dlcs: [{ played: true, checked: true }] });
  // One taken off does not come back.
  expect(mergeLibraries({ ...emptyLibrary(), items: [{ ...late, dlcs: [] }] }, { ...emptyLibrary(), items: [said] }).items[0]!.dlcs).toEqual([]);
});
