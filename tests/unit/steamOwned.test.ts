import { beforeEach, expect, it, vi } from "vitest";
import { LEFT_BY_SCRIPT, markLooked, notLooked, rememberOwned, takeOwned } from "@/services/imports/steamOwned";

const kept = new Map<string, string>();
vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
beforeEach(() => kept.clear());

it("marks a DLC bought later from the list the userscript leaves, and never one taken off", () => {
  const known = ["1", "2"].map((id) => ({ id, title: id, coverUrl: null }));
  const marked = () => takeOwned(known).map((d) => d.id);
  rememberOwned(["1"]);
  expect(marked()).toEqual(["1"]);
  localStorage.setItem(LEFT_BY_SCRIPT, '{"rgOwnedApps":[1,2]}');
  expect(marked()).toEqual(["2"]);
  localStorage.setItem(LEFT_BY_SCRIPT, "not a list");
  expect(marked()).toEqual([]);
  expect(localStorage.getItem(LEFT_BY_SCRIPT)).toBeNull();
});

it("looks for the DLCs of each game once, and again when you have something new", () => {
  const games = [{ id: "a" }, { id: "b" }];
  expect(notLooked(games)).toEqual([]);
  rememberOwned(["1"]);
  markLooked("a");
  expect(notLooked(games)).toEqual([{ id: "b" }]);
  rememberOwned(["1"]);
  expect(notLooked(games)).toEqual([{ id: "b" }]);
  rememberOwned(["1", "2"]);
  expect(notLooked(games)).toEqual(games);
});

it("tells once more what was told before older pages could lose it", () => {
  const known = [{ id: "1", title: "1", coverUrl: null }];
  localStorage.setItem("shelf:steam-told", "1");
  localStorage.setItem("shelf:steam-looked", "a");
  expect(notLooked([{ id: "a" }])).toEqual([{ id: "a" }]);
  expect(takeOwned(known)).toEqual(known);
  expect(takeOwned(known)).toEqual([]);
});
