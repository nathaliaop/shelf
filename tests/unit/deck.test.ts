import { expect, it } from "vitest";
import { makeItem } from "@/domain/factory";
import { deckVerdict } from "@/domain/progress";
import type { DeckReport } from "@/domain/schema";

it("makes one verdict of Valve's test and the players' reports", () => {
  const on = (valve: DeckReport["valve"], players: DeckReport["players"]) => deckVerdict(makeItem({ kind: "game", title: "x", deck: { valve, players, notes: [], mac: null, app: null, at: "2026-01-01" } }));
  expect([on("verified", "gold"), on("playable", "platinum"), on(null, "platinum"), on(null, "gold")]).toEqual(["well", "tweaks", "well", "tweaks"]);
  // Valve gave up on it, players did not.
  expect([on("unsupported", "gold"), on("unsupported", "silver"), on("unsupported", null), on(null, "borked")]).toEqual(["tweaks", "no", "no", "no"]);
  expect([on(null, null), deckVerdict(makeItem({ kind: "game", title: "x" }))]).toEqual([null, null]);
});
