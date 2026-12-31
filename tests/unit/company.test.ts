import { expect, it } from "vitest";
import { everyone, parsePeople, toDoTogether } from "@/domain/company";
import { emptyLibrary, makeItem, makeRun } from "@/domain/factory";
import { logViewing } from "@/domain/mutations";
import { mediaItemSchema } from "@/domain/schema";
import { emptyRows, fromRows, toRows } from "@/services/sync/rows";
import { company } from "@/features/shared/describe";

const film = makeItem({ kind: "movie", title: "Dune", withWhom: ["Bia"] });
const game = makeItem({ kind: "game", title: "Unravel Two", withWhom: ["Bia", "Lucas"] });
const alone = makeItem({ kind: "game", title: "Celeste" });
const library = { ...emptyLibrary(), items: [film, game, alone] };

it("reads names once each", () => expect(parsePeople(" Bia, Lucas,, Bia ")).toEqual(["Bia", "Lucas"]));
it("gathers what is still to do with each person", () => {
  expect(toDoTogether(library).map((g) => [g.person, g.items.length])).toEqual([["Bia", 2], ["Lucas", 1]]);
  expect(toDoTogether({ ...library, items: [logViewing({ finishedAt: "2026-05-01" })(film), alone] })).toEqual([]);
});
it("takes the company along when a movie is logged, unless told otherwise", () => {
  expect(logViewing({ finishedAt: "2026-05-01" })(film).runs[0]?.watchedWith).toEqual(["Bia"]);
  expect(logViewing({ finishedAt: "2026-05-01", watchedWith: [] })(film).runs[0]?.watchedWith).toEqual([]);
});
it("offers everyone written down and leaves being alone unsaid", () => {
  const seen = { ...alone, runs: [makeRun({ watchedWith: ["Solo", "Ana"] })] };
  expect(everyone({ ...library, items: [game, seen] })).toEqual(["Ana", "Bia", "Lucas"]);
  expect(company(makeRun({ watchedWith: ["solo"] }))).toBe("");
});
it("goes to the account and back, and is empty in an older diary", () => {
  expect(fromRows({ ...emptyRows(), ...toRows(library) }).items.map((i) => i.withWhom)).toEqual([["Bia"], ["Bia", "Lucas"], []]);
  const { withWhom: _, ...old } = alone;
  expect(mediaItemSchema.parse(old).withWhom).toEqual([]);
});
