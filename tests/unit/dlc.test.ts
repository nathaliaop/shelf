import { expect, it } from "vitest";
import { checkDlcs, dlcName, dlcsToCheck, dropDlc, keepDlc, otherDlcs, toggleDlc } from "@/domain/dlc";
import { emptyLibrary, makeItem } from "@/domain/factory";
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
  const game = [keepDlc(magic), keepDlc(magic), keepDlc(west), toggleDlc("1")].reduce((g, edit) => edit(g), makeItem({ kind: "game", title: "x" }));
  expect(game.dlcs).toEqual([{ ...magic, played: true, checked: false }, { ...west, played: false, checked: false }]);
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
  expect(done.dlcs[0]!.played).toBe(false);
  expect(dlcsToCheck([keepDlc(west)(done)])).toHaveLength(1);
});
