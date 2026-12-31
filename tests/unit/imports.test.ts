import { describe, expect, it } from "vitest";
import { emptyLibrary, makeItem, makeRun } from "@/domain/factory";
import { isOn, playedOn, playTimes, totalMins } from "@/domain/progress";
import { yearStats } from "@/domain/stats";
import { finishedBack, finishRun, stillPlaying } from "@/domain/mutations";
import { applyNxMatch, matchNxTitles, parseNxLog } from "@/services/imports/nx";
import { applySteam, bringSteam, matchSteam, steamItem, wasLeftOut } from "@/services/imports/steam";

const file = JSON.stringify({
  exportVersion: "1.0",
  users: [
    {
      id: "u1",
      name: "me",
      titles: [
        { id: "0100", name: "The Legend of Zelda™: Echoes of Wisdom", events: [], summary: { playtime: 7200, firstPlayed: 1_760_000_000, lastPlayed: 1_770_000_000, launches: 4 } },
        { id: "0200", name: "Tetris 99", summary: { playtime: 600 } },
        { broken: true },
      ],
    },
  ],
});
const zelda = makeItem({ kind: "game", title: "Zelda: Echoes of Wisdom", platform: "Switch 1", status: "active", runs: [makeRun({ timeMins: 90 })] });
const library = { ...emptyLibrary(), items: [zelda] };

describe("NX Activity Log", () => {
  it("matches titles despite trademarks and long names", () => {
    const [match, other] = matchNxTitles(parseNxLog(file), library);
    expect(match?.item?.id).toBe(zelda.id);
    expect(match?.addedMins).toBe(30);
    expect(other?.item).toBeNull();
  });
  it("tops up to the console's total, and does nothing the second time", () => {
    const [match] = matchNxTitles(parseNxLog(file), library);
    const updated = applyNxMatch(match!, "2026-06-06");
    expect(totalMins(updated)).toBe(120);
    expect(matchNxTitles(parseNxLog(file), { ...library, items: [updated] })[0]?.addedMins).toBe(0);
  });
  it("keeps old games out of Playing and out of this year's hours", () => {
    const old = { id: "1", name: "Old", mins: 600, firstPlayed: "2018-03-01", lastPlayed: "2018-04-01" };
    const bring = (lastPlayed: string) => applyNxMatch({ title: { ...old, lastPlayed }, item: null, addedMins: 600 }, "2026-06-06");
    expect([bring("2018-04-01").status, bring("2026-05-01").status]).toEqual(["finished", "active"]);
    expect([bring("2018-04-01").runs[0]?.finishedAt, bring("2018-04-01").goal100]).toEqual(["2018-04-01", false]);
    const items = [bring("2018-04-01")];
    expect(yearStats({ ...emptyLibrary(), items }, 2026, "2026-06-06").games.mins).toBe(0);
    expect(yearStats({ ...emptyLibrary(), items }, 2018, "2026-06-06").games.mins).toBeCloseTo(600);
  });
  it("does not call an old game finished when it was barely played", () => {
    const title = { id: "1", name: "Demo", mins: 30, firstPlayed: "2018-03-01", lastPlayed: "2018-03-02" };
    const now = "2026-06-06";
    const tried = applyNxMatch({ title, item: null, addedMins: 30 }, now);
    expect(tried).toMatchObject({ status: "dropped", runs: [{ finishedAt: null, lastAt: "2018-03-02" }] });
    const more = (mins: number, lastPlayed: string) => applyNxMatch({ title: { ...title, mins: 30 + mins, lastPlayed }, item: tried, addedMins: mins }, now).status;
    expect([more(10, "2018-04-01"), more(300, "2018-04-01"), more(10, "2026-06-01")]).toEqual(["dropped", "finished", "active"]);
    const long = { ...tried, runs: tried.runs.map((r) => ({ ...r, timeMins: 600 })) };
    expect(applyNxMatch({ title: { ...title, mins: 610 }, item: long, addedMins: 10 }, now).status).toBe("dropped");
    expect(finishedBack("2018-03-02")(tried)).toMatchObject({ status: "finished", goal100: false, runs: [{ finishedAt: "2018-03-02" }] });
  });
  it("picks a finished game up again only if the import finished it", () => {
    const title = { id: "1", name: "Old", mins: 600, firstPlayed: "2018-03-01", lastPlayed: "2018-04-01" };
    const old = applyNxMatch({ title, item: null, addedMins: 600 }, "2026-06-06");
    const again = (item: typeof old) => applyNxMatch({ title: { ...title, mins: 660, lastPlayed: "2026-06-01" }, item, addedMins: 60 }, "2026-06-06");
    expect(again(old)).toMatchObject({ status: "active", runs: [{ finishedAt: null, timeMins: 660 }] });
    const mine = finishRun("2018-05-01")(stillPlaying(old));
    expect(again(mine)).toMatchObject({ status: "finished", runs: [{ finishedAt: "2018-05-01" }] });
  });
  it("explains files it cannot use", () => {
    expect(() => parseNxLog("nope")).toThrow(/not JSON/);
    expect(() => parseNxLog("{}")).toThrow(/does not look like/);
  });
});

describe("Steam", () => {
  it("updates hours and achievements without lowering anything", () => {
    const celeste = makeItem({ kind: "game", title: "Celeste", platform: "Steam Deck", status: "active", runs: [makeRun({ timeMins: 500 })] });
    const game = { appId: "504230", name: "Celeste", playtimeMins: 400, deckMins: 0, lastPlayed: null };
    const { tracked } = matchSteam({ ...emptyLibrary(), items: [celeste] }, [game]);
    expect(tracked).toHaveLength(1);
    const a = { id: "A", name: "A", description: "", iconUrl: null, rarity: 5, unlocked: true, unlockedAt: null };
    const synced = applySteam(game, [a], "2026-06-06")(celeste);
    expect(totalMins(synced)).toBe(500);
    // Steam says where it was played, whatever was written here before.
    expect(synced.platform).toBe("Steam");
    expect(synced.completedAt).toBe("2026-06-06");
  });
});

it("tells a Steam game being played from one left long ago, until it is played again", () => {
  const at = (day: string | null, playtimeMins: number) => ({ appId: "1", name: "x", playtimeMins, deckMins: 0, lastPlayed: day ? Date.parse(day) / 1000 : null });
  const now = "2026-06-06";
  const old = steamItem(at("2020-02-02T12:00:00Z", 600), now);
  expect(steamItem(at("2026-06-01T12:00:00Z", 600), now).status).toBe("active");
  expect(old).toMatchObject({ status: "finished", runs: [{ finishedAt: "2020-02-02" }] });
  expect(steamItem(at("2020-02-02T12:00:00Z", 30), now).status).toBe("dropped");
  expect(steamItem(at(null, 600), now).status).toBe("dropped");
  const done = { id: "A", name: "A", description: "", iconUrl: null, rarity: 5, unlocked: true, unlockedAt: "2020-01-20" };
  expect(applySteam(at("2020-02-02T12:00:00Z", 600), [done], now)(old)).toMatchObject({ status: "finished", completedAt: "2020-01-20" });
  // Short, but with nothing left to do in it.
  const short = at("2020-02-02T12:00:00Z", 40);
  expect(applySteam(short, [done], now)(steamItem(short, now))).toMatchObject({ status: "finished", runs: [{ finishedAt: "2020-02-02" }] });
  expect(applySteam(short, [{ ...done, unlocked: false, unlockedAt: null }], now)(steamItem(short, now)).status).toBe("dropped");
  expect(applySteam(at("2026-06-05T12:00:00Z", 660), [], now)(old)).toMatchObject({ status: "active", runs: [{ finishedAt: null, timeMins: 660 }] });
});

it("guesses how each Steam game goes on the shelf, and takes your word over it", () => {
  const now = "2026-06-06";
  const game = (day: string | null, mins: number) => ({ appId: "1", name: "x", playtimeMins: mins, deckMins: 0, lastPlayed: day ? Date.parse(`${day}T12:00:00Z`) / 1000 : null });
  const done = [{ id: "A", name: "A", description: "", iconUrl: null, rarity: 5, unlocked: true, unlockedAt: "2026-06-04" }];
  expect(bringSteam(game("2026-06-04", 600), [], now).status).toBe("active");
  expect(bringSteam(game("2026-06-04", 600), done, now)).toMatchObject({ status: "finished", completedAt: "2026-06-04", runs: [{ finishedAt: "2026-06-04" }] });
  expect(bringSteam(game("2020-02-02", 40), [], now, "finished")).toMatchObject({ status: "finished", runs: [{ finishedAt: "2020-02-02", timeMins: 40 }] });
  expect(bringSteam(game("2020-02-02", 600), [], now, "active")).toMatchObject({ status: "active", runs: [{ finishedAt: null }] });
  expect(bringSteam(game("2020-02-02", 600), [], now, "dropped")).toMatchObject({ status: "dropped", runs: [{ finishedAt: null, timeMins: 600 }] });
  // Opened for a minute is not given up on. It waits, with its minute, until it is really played.
  const opened = bringSteam(game("2020-02-02", 1), [], now);
  expect(opened).toMatchObject({ status: "queued", runs: [{ finishedAt: null, timeMins: 1 }] });
  expect(applySteam(game("2020-02-02", 1), [], now)(opened).status).toBe("queued");
  expect(applySteam(game("2026-06-05", 60), [], now)(opened)).toMatchObject({ status: "active", runs: [{ timeMins: 60 }] });
  expect(bringSteam(game("2020-02-02", 600), [], now, "queued")).toMatchObject({ status: "queued", runs: [{ finishedAt: null, timeMins: 600 }] });
  expect(bringSteam(game("2020-02-02", 1), [], now, "dropped").status).toBe("dropped");
  // Finished and still after the rest: later hours do not open it again.
  const hunt = bringSteam(game("2020-02-02", 600), [], now, "hunting");
  expect(hunt).toMatchObject({ status: "finished", goal100: true, completedAt: null });
  expect(applySteam(game("2026-06-05", 660), [], now)(hunt)).toMatchObject({ status: "finished", goal100: true, runs: [{ timeMins: 660 }] });
  // Steam forgot the day: finished, but not today.
  const long = bringSteam(game(null, 600), [], now, "finished");
  expect(long).toMatchObject({ status: "finished", runs: [{ timeMins: 600 }] });
  expect(long.runs.some((r) => r.finishedAt === now)).toBe(false);
});

it("puts a Steam game on the Deck when most of it was played there", () => {
  const on = (deckMins: number) => steamItem({ appId: "1", name: "x", playtimeMins: 100, deckMins, lastPlayed: null }, "2026-06-06").platform;
  expect([on(0), on(50), on(51)]).toEqual(["Steam", "Steam", "Steam Deck"]);
});

it("shares the hours of a Steam game between the Deck and the computer, as one game", () => {
  const played = { appId: "1", name: "x", playtimeMins: 100, deckMins: 75, lastPlayed: null };
  const game = applySteam(played, [], "2026-06-06")(steamItem(played, "2026-06-06"));
  expect(playedOn(game)).toEqual([{ platform: "Steam Deck", share: 0.75 }, { platform: "Steam", share: 0.25 }]);
  expect(isOn(game, "Steam") && isOn(game, "Steam Deck")).toBe(true);
  const stats = yearStats({ ...emptyLibrary(), items: [{ ...game, runs: [makeRun({ startedAt: "2026-06-01", timeMins: 100 })] }] }, 2026, "2026-06-06").games;
  expect(stats).toMatchObject({ played: 1, mins: 100, platforms: [{ platform: "Steam Deck", mins: 75 }, { platform: "Steam", mins: 25 }] });
  expect(playedOn({ ...game, platform: "PS5" })).toEqual([{ platform: "PS5", share: 1 }]);
});

it("keeps one game when it was played on both Steam and the Switch, with the hours of each", () => {
  const steam = { appId: "1", name: "Hades", playtimeMins: 100, deckMins: 40, lastPlayed: null };
  const nx = { id: "9", name: "Hades", mins: 300, firstPlayed: "2020-01-01", lastPlayed: "2020-02-01" };
  const once = (item: ReturnType<typeof steamItem>, title = nx) => applyNxMatch(matchNxTitles([title], { ...emptyLibrary(), items: [item] })[0]!, "2026-06-06");
  const onSteamFirst = once(steamItem(steam, "2026-06-06"));
  expect(onSteamFirst).toMatchObject({ platform: "Steam", source: "steam", externalId: "1", runs: [{ timeMins: 400 }] });
  expect(playTimes(once(onSteamFirst, { ...nx, mins: 330 }))).toEqual([{ platform: "Steam Deck", mins: 40 }, { platform: "Steam", mins: 60 }, { platform: "Switch 1", mins: 330 }]);
  const onSwitchFirst = applyNxMatch({ title: nx, item: null, addedMins: 300 }, "2026-06-06");
  const { tracked, untracked } = matchSteam({ ...emptyLibrary(), items: [onSwitchFirst] }, [steam]);
  expect(untracked).toEqual([]);
  const synced = applySteam({ ...steam, playtimeMins: 130 }, [], "2026-06-06")(applySteam(steam, [], "2026-06-06")(tracked[0]!.item));
  expect(synced).toMatchObject({ platform: "Switch 1", source: "nx", runs: [{ timeMins: 430 }] });
  expect(playTimes(synced)).toEqual([{ platform: "Switch 1", mins: 300 }, { platform: "Steam Deck", mins: 40 }, { platform: "Steam", mins: 90 }]);
});

it("keeps out a Steam game you did not bring last time, until you play it again", () => {
  const game = { appId: "1", name: "Ori", playtimeMins: 1, deckMins: 0, lastPlayed: Date.parse("2025-01-01T00:00:00Z") / 1000 } as Parameters<typeof wasLeftOut>[0];
  const shelf = (lastSteamSync: string | null, tombstones = {}) => ({ settings: { ...emptyLibrary().settings, lastSteamSync }, tombstones });
  expect(wasLeftOut(game, shelf(null))).toBe(false);
  expect(wasLeftOut(game, shelf("2026-12-30T00:00:00Z"))).toBe(true);
  expect(wasLeftOut(game, shelf("2024-12-30T00:00:00Z"))).toBe(false);
  expect(wasLeftOut(game, shelf("2024-12-30T00:00:00Z", { "game-ori": "2025-01-02T00:00:00Z" }))).toBe(true);
  const unopened = { ...game, playtimeMins: 0, lastPlayed: null };
  expect(wasLeftOut(unopened, shelf("2026-12-30T00:00:00Z"))).toBe(false);
  expect(wasLeftOut(unopened, shelf("2026-12-30T00:00:00Z", { "steam-1": "2026-12-30T00:00:00Z" }))).toBe(true);
});

it("offers a Steam game never opened, and puts it in the queue with no hours", () => {
  const game = { appId: "7", name: "Wrapped", playtimeMins: 0, deckMins: 0, lastPlayed: null };
  expect(matchSteam(emptyLibrary(), [game])).toEqual({ tracked: [], untracked: [], unplayed: [game] });
  expect(bringSteam(game, [], "2026-12-30")).toMatchObject({ status: "queued", runs: [] });
});

it("a synced game gets the picture the store has, and keeps one you chose", () => {
  const game = { appId: "1", name: "x", playtimeMins: 100, deckMins: 0, lastPlayed: null };
  const cover = "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1/portrait.png";
  const old = steamItem(game, "2026-06-06");
  const synced = applySteam({ ...game, cover }, [], "2026-06-06");
  expect(synced(old).coverUrl).toBe(cover);
  // The store changed the picture, and with it the address.
  expect(applySteam({ ...game, cover: cover.replace("portrait", "new") }, [], "2026-06-06")(synced(old)).coverUrl).toBe(cover.replace("portrait", "new"));
  expect(synced({ ...old, coverUrl: "https://example.com/mine.jpg" }).coverUrl).toBe("https://example.com/mine.jpg");
});
