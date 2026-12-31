import { expect, it } from "vitest";
import { storiesFrom } from "@/services/tvmaze";

const answer = { name: "Pluribus", premiered: "2025-11-07", _embedded: { episodes: [{ season: 1, number: 1, summary: "<p>Carol &amp; the <b>others</b>.</p>" }, { season: 1, number: 2, summary: null }, { season: 2, number: 1, summary: "<p>Later.</p>" }] } };

it("tells the episodes of that season, without the marks of a page", () => {
  expect(storiesFrom(answer, "Pluribus", 2025, 1)).toEqual({ 1: "Carol & the others ." });
});
it("does not tell the story of another show", () => {
  expect(storiesFrom(answer, "Plurality", 2025, 1)).toEqual({});
  expect(storiesFrom(answer, "Pluribus", 1998, 1)).toEqual({});
  expect(storiesFrom(null, "Pluribus", 2025, 1)).toEqual({});
});
