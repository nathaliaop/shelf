import { expect, it, test } from "vitest";
import { hasWords, isTyping, mentions, saysMore } from "@/domain/text";

test("a title is matched from the start of its words, never from the middle of one", () => {
  expect(hasWords("How I Met Your Mother", "met")).toBe(true);
  expect(hasWords("How I Met Your Mother", "how i m")).toBe(true);
  expect(hasWords("How I Met Your Mother", "oth")).toBe(false);
  expect(hasWords("Café: o livro", "cafe o")).toBe(true);
  expect(hasWords("Anything", "")).toBe(true);
});

it("a few letters only find names that begin with them", () => {
  const mother = ["How I Met Your Mother", ""];
  expect([isTyping(mother, "me"), isTyping(mother, "met"), isTyping(mother, "moth"), isTyping(mother, "ho"), isTyping(mother, "")]).toEqual([false, false, true, true, true]);
  expect(isTyping(["A Espada", "Metal"], "me")).toBe(true);
});

it("finds Japanese anywhere in a title, and other words from their start", () => {
  expect([mentions("葬送のフリーレン", "フリーレン"), mentions("Café: o livro", "livro"), mentions("Mother", "oth")]).toEqual([true, true, false]);
});

it("a second name that only says the first one again is not worth a line", () => {
  expect([saysMore("DUNA - (Pocket 12)", "Duna"), saysMore("", "Duna"), saysMore("Dune", "Duna")]).toEqual([false, false, true]);
});
