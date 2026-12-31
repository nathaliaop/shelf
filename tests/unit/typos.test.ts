import { expect, it } from "vitest";
import { almostHas } from "@/domain/typos";
import { spelledRight } from "@/services/wikipedia";

it("finds a title through a missed, extra, wrong or swapped letter", () => {
  for (const [name, typed] of [
    ["The Witcher 3: Wild Hunt", "the wicher"],
    ["The Witcher 3: Wild Hunt", "wittcher 3"],
    ["Hollow Knight", "holow kinght"],
    ["Hollow Knight", "hollowknight"],
    ["Metaphor: ReFantazio", "metafor"],
    ["Metaphor: ReFantazio", "refantasio"],
    ["Dom Casmurro", "dom casmuro"],
    ["Breaking Bad", "braking bad"],
    ["Interstellar", "intersteler"],
    ["Frieren", "frieran"],
    ["Ação", "açao"],
  ] as const) expect([typed, almostHas(name, typed)]).toEqual([typed, name !== "Ação"]);
});

it("does not take a short word or a number for another", () => {
  for (const [name, typed] of [["Metal", "meta"], ["Dune", "done"], ["Portal 2", "portal 3"], ["Dark", "bark"], ["Breaking Bad", "braking mad"], ["Severance", "succession"], ["Anything", ""]] as const)
    expect([typed, almostHas(name, typed)]).toEqual([typed, false]);
});

it("takes the closest name there is, without what tells namesakes apart", () => {
  expect(spelledRight(["Annette Frier", "Friends", "Frieren"], "frieran")).toBe("Frieren");
  expect(spelledRight(["Interstellar (film)", "Interstellar travel"], "intersteler")).toBe("Interstellar");
  expect(spelledRight(["Interstellar (film)"], "interstellar")).toBeNull();
  expect(spelledRight(["Friends"], "zorbaz")).toBeNull();
});
