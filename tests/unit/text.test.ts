import { expect, test } from "vitest";
import { hasWords } from "@/domain/text";

test("a title is matched from the start of its words, never from the middle of one", () => {
  expect(hasWords("How I Met Your Mother", "met")).toBe(true);
  expect(hasWords("How I Met Your Mother", "how i m")).toBe(true);
  expect(hasWords("How I Met Your Mother", "oth")).toBe(false);
  expect(hasWords("Café: o livro", "cafe o")).toBe(true);
  expect(hasWords("Anything", "")).toBe(true);
});
