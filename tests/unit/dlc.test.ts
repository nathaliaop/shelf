import { expect, it } from "vitest";
import { dlcName, dropDlc, keepDlc, otherDlcs, toggleDlc } from "@/domain/dlc";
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
  expect(game.dlcs).toEqual([{ ...magic, played: true }, { ...west, played: false }]);
  expect(otherDlcs([magic, west, { ...west, id: "3" }], game.dlcs).map((d) => d.id)).toEqual(["3"]);
  // They travel to the other devices too.
  expect(toRows({ ...emptyLibrary(), items: [game] }).media_items[0]!["metadata_json"]).toMatchObject({ dlcs: game.dlcs });
  expect(dropDlc("1")(game).dlcs.map((d) => d.id)).toEqual(["2"]);
});
