import { beforeEach, expect, it, vi } from "vitest";
import { emptyLibrary, makeItem, makeRun } from "@/domain/factory";

const callApi = vi.hoisted(() => vi.fn());
vi.mock("@/services/http", () => ({ callApi }));

const HOUR = 3_600_000;
const ago = (hours: number): string => new Date(Date.now() - hours * HOUR).toISOString();
const game = (appId: string, playtimeMins: number, hoursAgo: number) => ({ appId, name: `Game ${appId}`, playtimeMins, deckMins: 0, lastPlayed: Math.floor((Date.now() - hoursAgo * HOUR) / 1000) });
const known = makeItem({ id: "mine", kind: "game", title: "Game 1", platform: "Steam", source: "steam", externalId: "1", status: "active", runs: [makeRun({ startedAt: "2026-01-01", timeMins: 60 })] });

beforeEach(() => {
  vi.resetModules();
  callApi.mockReset();
});
async function load(lastSteamSync: string | null, tombstones: Record<string, string> = {}) {
  const { useShelf } = await import("@/store/shelfStore");
  const blank = emptyLibrary();
  useShelf.setState({ library: { ...blank, items: [known], tombstones, settings: { ...blank.settings, steamId: "76561190000000000", lastSteamSync } }, demo: false });
  return { find: (await import("@/services/steamNews")).findSteamNews, items: () => useShelf.getState().library.items, settings: () => useShelf.getState().library.settings };
}
const answer = (games: ReturnType<typeof game>[]) => callApi.mockImplementation(async (url: string) => (url.includes("achievements") ? { achievements: [] } : { games }));

it("adds the new hours and the games played since, and not the ones left out", async () => {
  const { find, items, settings } = await load(ago(10));
  answer([game("1", 90, 1), game("2", 30, 2), game("3", 500, 200)]);
  await find();
  expect(items().map((i) => [i.id, i.runs.at(-1)!.timeMins])).toEqual([["mine", 90], ["steam-2", 30]]);
  expect(Date.now() - Date.parse(settings().lastSteamSync!)).toBeLessThan(HOUR);
  callApi.mockClear();
  await find();
  expect(callApi).not.toHaveBeenCalled();
});

it("waits for the first sync, which is yours, and for a few hours after each", async () => {
  await (await load(null)).find();
  await (await load(ago(1))).find();
  expect(callApi).not.toHaveBeenCalled();
});

it("leaves alone a game taken off the shelf until it is played again", async () => {
  const { find, items } = await load(ago(48), { "steam-2": ago(5), "steam-3": ago(5) });
  answer([game("2", 30, 20), game("3", 30, 1)]);
  await find();
  expect(items().map((i) => i.id)).toEqual(["mine", "steam-3"]);
});

it("knows a removed game by its name, when it was added by hand", async () => {
  const { find, items } = await load(ago(10));
  const { putItems, removeItem } = await import("@/store/shelfStore");
  putItems([makeItem({ id: "by-hand", kind: "game", title: "Game 2", source: "rawg", externalId: "77" })]);
  removeItem("by-hand");
  answer([game("2", 30, 2)]);
  await find();
  expect(items().map((i) => i.id)).toEqual(["mine"]);
});

it("keeps the day it was last right when Steam does not answer, and does not insist", async () => {
  const before = ago(10);
  const { find, settings } = await load(before);
  callApi.mockRejectedValue(new Error("offline"));
  await find();
  await find();
  expect(callApi).toHaveBeenCalledTimes(1);
  expect(settings().lastSteamSync).toBe(before);
});
