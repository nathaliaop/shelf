import { afterEach, expect, it } from "vitest";
import { makeItem, makeRun } from "@/domain/factory";
import { pacesOf, setPaces } from "@/domain/pace";
import { estimateMins } from "@/domain/progress";
import type { MediaItem } from "@/domain/types";

const DAY = "2026-06-10";
const book = (progress: number, timeMins: number, more: Partial<MediaItem> = {}): MediaItem =>
  makeItem({ kind: "book_fiction", title: "x", runs: [makeRun({ progress, timeMins, startedAt: DAY })], ...more });
const fresh = makeItem({ kind: "book_nonfiction", title: "new" });

afterEach(() => setPaces({}));

it("starts at the guess and moves to your own pace as you read", () => {
  const paces = [0, 1, 4, 20].map((n) => pacesOf([fresh, ...Array.from({ length: n }, () => book(300, 300))]).book_nonfiction!);
  expect(paces.map((p) => Number(p.toFixed(2)))).toEqual([1.5, 1.13, 1.04, 1.01]);
});

it("estimates a book not begun at your pace, and one begun at its own", () => {
  setPaces(pacesOf([fresh, ...Array.from({ length: 20 }, () => book(300, 300))]));
  expect(estimateMins(fresh, 200)).toBe(202);
  expect(estimateMins(book(100, 200), 50)).toBe(100);
});

it("learns nothing from its own estimates, from audiobooks, or from times that cannot be", () => {
  const paces = pacesOf([fresh, book(200, 300), book(300, 600, { format: "Audiobook" }), book(300, 10), book(10, 900)]);
  expect(paces.book_nonfiction).toBe(1.5);
});

it("keeps technical books and manga apart from the rest", () => {
  const paces = pacesOf([book(300, 300), makeItem({ kind: "book_technical", title: "t" }), makeItem({ kind: "manga", title: "m" })]);
  expect([paces.book_technical, paces.manga].map((p) => Number(p!.toFixed(6)))).toEqual([3, 7]);
});
