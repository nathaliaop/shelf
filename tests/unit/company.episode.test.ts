import { expect, it } from "vitest";
import { everyone, peopleOf, togglePerson } from "@/domain/company";
import { makeItem } from "@/domain/factory";
import { mediaItemSchema } from "@/domain/schema";

it("keeps who was there for one episode, and forgets the empty ones", () => {
  const show = makeItem({ kind: "tv", title: "Black Mirror", withWhom: ["Ana"] });
  const one = togglePerson("s1e1", "Bia")(show);
  expect(one.episodeWith).toEqual({ s1e1: ["Bia"] });
  expect(peopleOf(one)).toEqual(["Ana", "Bia"]);
  expect(everyone({ items: [one] } as Parameters<typeof everyone>[0])).toEqual(["Ana", "Bia"]);
  expect(togglePerson("s1e1", "Bia")(one).episodeWith).toEqual({});
});

it("opens a diary written before this existed", () => {
  const { episodeWith: _, ...old } = makeItem({ kind: "tv", title: "X" });
  expect(mediaItemSchema.parse(old).episodeWith).toEqual({});
});
