import { describe, expect, it } from "vitest";
import { makeItem, makeRun } from "@/domain/factory";
import { addGoal, addSeason, dropItem, finishRun, logUnits, logViewing, reachMinute, reachPercent, reachUnit, reachUnitIn, removeRun, startRun, switchCopy, toggleAchievement, toggleEpisode, toggleGoal, unstart } from "@/domain/mutations";
import { completion, currentRun, formatsOf, nextEpisode, progressOf, readyEpisodes } from "@/domain/progress";
import { mediaItemSchema } from "@/domain/schema";
import type { Copy, Format } from "@/domain/types";

const DAY = "2026-06-10";
const book = makeItem({ kind: "book_fiction", title: "Piranesi", totalUnits: 100, status: "active", runs: [makeRun({ startedAt: "2026-06-01", progress: 50, timeMins: 100 })] });

describe("reading", () => {
  it("adds pages and time at your own pace", () => {
    const run = currentRun(logUnits(15, DAY)(book));
    expect(run).toMatchObject({ progress: 65, timeMins: 130, finishedAt: null });
  });
  it("finishes at the last page and never goes past it", () => {
    expect(currentRun(reachUnit(5, DAY)(reachUnit(40, DAY)(book)))?.progress).toBe(5);
    const done = logUnits(80, DAY)(book);
    expect(done.status).toBe("finished");
    expect(currentRun(done)).toMatchObject({ progress: 100, finishedAt: DAY });
  });
  it("opens a second run when you read it again", () => {
    const again = startRun("2026-07-01")(finishRun(DAY)(book));
    expect(again.runs.map((r) => r.number)).toEqual([1, 2]);
    expect(progressOf(again)?.done).toBe(0);
  });
  it("does not show 100% before the end", () => {
    const nearly = makeItem({ kind: "book_fiction", title: "x", totalUnits: 1000, runs: [makeRun({ progress: 999 })] });
    expect(progressOf(nearly)?.percent).toBe(99);
  });
});

describe("series", () => {
  const show = addSeason(1, 3, 50)(makeItem({ kind: "tv", title: "Severance" }));
  it("ticks episodes, counts their minutes and finishes after the last", () => {
    const two = toggleEpisode("s1e2", DAY)(toggleEpisode("s1e1", DAY)(show));
    expect(nextEpisode(two)?.id).toBe("s1e3");
    expect(currentRun(two)?.timeMins).toBe(100);
    expect(toggleEpisode("s1e3", DAY)(two).status).toBe("finished");
  });
  it("unticks an episode and reopens the show", () => {
    const all = show.episodes.reduce((i, e) => toggleEpisode(e.id, DAY)(i), show);
    const undone = toggleEpisode("s1e2", DAY)(all);
    expect(undone.status).toBe("active");
    expect(currentRun(undone)).toMatchObject({ finishedAt: null, timeMins: 100 });
  });
  it("skips what has not aired", () => {
    const airing = { ...show, episodes: show.episodes.map((e) => (e.number === 3 ? { ...e, airDate: "2026-06-20" } : e)) };
    expect(readyEpisodes(airing, DAY)).toHaveLength(2);
  });
});

describe("movies and games", () => {
  it("keeps each viewing with its own place and company", () => {
    const film = makeItem({ kind: "movie", title: "Dune", minsPerUnit: 166 });
    const twice = logViewing({ finishedAt: DAY, location: "home" })(logViewing({ finishedAt: "2026-03-01", location: "theater", watchedWith: ["Bia"] })(film));
    expect(twice.runs.map((r) => [r.number, r.location, r.timeMins])).toEqual([
      [1, "theater", 166],
      [2, "home", 166],
    ]);
    expect(removeRun(twice.runs[0]!.id)(twice).runs.map((r) => r.number)).toEqual([1]);
  });
  it("dates 100% when the last goal is ticked, and takes it back", () => {
    const one = addGoal("All seals", DAY)(makeItem({ kind: "game", title: "Zelda" }));
    const id = one.checklist[0]!.id;
    const done = toggleGoal(id, DAY)(one);
    expect(done.completedAt).toBe(DAY);
    expect(completion(done)?.percent).toBe(100);
    expect(toggleGoal(id, DAY)(done).completedAt).toBeNull();
  });
});

describe("the road to 100%", () => {
  it("counts achievements and goals in one list, and settles when the last is ticked", () => {
    const achievement = (id: string) => ({ id, name: id, description: "", iconUrl: null, rarity: null, unlocked: false, unlockedAt: null });
    const game = addGoal("mine", DAY)(makeItem({ kind: "game", title: "Zelda", achievements: [achievement("a")], achievementTotals: { unlocked: 0, total: 1 } }));
    const one = toggleAchievement("a", DAY)(game);
    expect(one.achievementTotals?.unlocked).toBe(1);
    expect(one.completedAt).toBeNull();
    const all = toggleGoal(game.checklist[0]!.id, DAY)(one);
    expect(all.completedAt).toBe(DAY);
    expect(toggleAchievement("a", DAY)(all)).toMatchObject({ completedAt: null, achievementTotals: { unlocked: 0 } });
  });
});

describe("a place in an ebook or audiobook", () => {
  const run = makeRun({ startedAt: "2026-06-01" });
  it("takes a page past the end as a longer edition, not as the end", () => {
    const short = { ...book, totalUnits: 100 };
    expect(reachUnitIn(120, 150, DAY)(short)).toMatchObject({ totalUnits: 150, status: "active", runs: [{ progress: 120 }] });
    expect(reachUnitIn(120, null, DAY)(short)).toMatchObject({ totalUnits: null, status: "active" });
    expect(reachUnitIn(100, null, DAY)(short)).toMatchObject({ totalUnits: 100, status: "finished" });
  });
  it("keeps the percentage Kindle showed and works the pages out", () => {
    const kindle = makeItem({ kind: "book_fiction", title: "x", format: "Ebook", totalUnits: 61, runs: [run] });
    for (const percent of [1, 35, 99]) expect(progressOf(reachPercent(percent, DAY)(kindle))).toMatchObject({ percent, unit: "percent" });
    expect(currentRun(reachPercent(50, DAY)(kindle))?.progress).toBe(31);
    expect(reachPercent(100, DAY)(kindle)).toMatchObject({ status: "finished", runs: [{ progress: 61, finishedAt: DAY }] });
  });
  it("does not need to know how many pages there are", () => {
    const kindle = makeItem({ kind: "book_fiction", title: "x", format: "Ebook", runs: [run] });
    expect(progressOf(reachPercent(35, DAY)(kindle))?.percent).toBe(35);
    expect(progressOf(finishRun(DAY)(kindle))?.percent).toBe(100);
  });
  it("counts an audiobook in time, and the end finishes it", () => {
    const audio = makeItem({ kind: "book_fiction", title: "x", format: "Audiobook", totalUnits: 300, audioMins: 600, runs: [run] });
    const half = reachMinute(300, DAY)(audio);
    expect(progressOf(half)).toMatchObject({ done: 300, total: 600, percent: 50, unit: "minutes" });
    expect(currentRun(half)).toMatchObject({ progress: 150, timeMins: 300 });
    expect(currentRun(reachMinute(200, DAY)(half))?.timeMins).toBe(200);
    expect(reachMinute(600, DAY)(audio).status).toBe("finished");
    expect(progressOf(reachMinute(90, DAY)({ ...audio, audioMins: null }))).toMatchObject({ done: 90, percent: null });
  });
});

describe("one book in two copies", () => {
  const copy = (format: Format, edition = ""): Copy => ({ format, edition });
  const run = makeRun({ startedAt: "2026-01-01", progress: 100, timeMins: 150 });
  const paper = makeItem({ kind: "book_fiction", title: "x", format: "Physical", alsoIn: [copy("Audiobook")], totalUnits: 400, audioMins: 600, runs: [run], status: "active" });
  it("goes on from the same part of the book", () => {
    const heard = switchCopy(copy("Audiobook"))(paper);
    expect(progressOf(heard)).toMatchObject({ done: 150, total: 600, percent: 25 });
    expect(formatsOf(heard)).toEqual(["Audiobook", "Physical"]);
    const further = reachMinute(300, "2026-01-02")(heard);
    expect(progressOf(switchCopy(copy("Physical"))(further))).toMatchObject({ done: 200, unit: "pages" });
    expect(progressOf(switchCopy(copy("Ebook"))(further))).toMatchObject({ done: 50, unit: "percent" });
  });
  it("remembers the edition each reading was in, at the same page", () => {
    const deluxe = copy("Physical", "Anniversary");
    const special = switchCopy(deluxe)({ ...paper, alsoIn: [deluxe] });
    expect(special).toMatchObject({ format: "Physical", edition: "Anniversary", alsoIn: [copy("Physical")] });
    expect(special.runs).toEqual([{ ...run, edition: "Anniversary" }]);
    expect(currentRun(startRun(DAY)(finishRun(DAY)(special)))?.edition).toBe("Anniversary");
  });
  it("opens a diary that only knew the formats", () => {
    const { edition: _, ...old } = paper;
    expect(mediaItemSchema.parse({ ...old, alsoIn: ["Audiobook"] })).toEqual(paper);
  });
  it("only changes the copy when nothing is being read", () => {
    const waiting = { ...paper, runs: [], status: "queued" as const };
    expect(switchCopy(copy("Audiobook"))(waiting)).toEqual({ ...waiting, format: "Audiobook", alsoIn: [copy("Physical")] });
  });
});

describe("unstart", () => {
  it("drops an empty accidental run and puts the item back in the queue", () => {
    const started = startRun(DAY)(makeItem({ kind: "book_fiction", title: "Book", pinned: true }));
    const reset = unstart({ ...started, later: true });
    expect(reset).toMatchObject({ status: "queued", runs: [], later: false, pinned: false });
  });

  it("clears finishedAt and removes an empty finished run, while keeping real history when hours exist", () => {
    const accidental = finishRun(DAY)(makeItem({ kind: "book_fiction", title: "Book", totalUnits: 200 }));
    expect(unstart(accidental)).toMatchObject({ status: "queued", runs: [] });

    const playedGame = makeItem({
      kind: "game",
      title: "Hades",
      status: "finished",
      goal100: true,
      runs: [makeRun({ startedAt: "2026-01-01", finishedAt: DAY, timeMins: 45 })],
    });
    const reset = unstart(playedGame);
    expect(reset).toMatchObject({ status: "queued", goal100: null });
    expect(reset.runs).toHaveLength(1);
    expect(reset.runs[0]).toMatchObject({ finishedAt: null, timeMins: 45 });
  });

  it("moves dropped items back to queued", () => {
    const dropped = makeItem({ kind: "movie", title: "Film", status: "dropped" });
    expect(unstart(dropped)).toMatchObject({ status: "queued", runs: [] });
  });

  it("drops finished items by clearing finishedAt while keeping hours", () => {
    const game = makeItem({
      kind: "game",
      title: "Hades",
      status: "finished",
      pinned: true,
      goal100: true,
      runs: [makeRun({ startedAt: "2026-01-01", finishedAt: DAY, timeMins: 120 })],
    });
    const dropped = dropItem(game);
    expect(dropped).toMatchObject({ status: "dropped", later: false, pinned: false, goal100: null });
    expect(dropped.runs[0]).toMatchObject({ finishedAt: null, timeMins: 120 });
  });
});

