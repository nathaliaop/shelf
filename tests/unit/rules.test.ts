import { describe, expect, it } from "vitest";
import { sampleLibrary } from "@/data/sample";
import { byMonth, finishedIn, matches } from "@/domain/archive";
import { addDays, daysBetween, quarterOf } from "@/domain/dates";
import { makeItem, makeRun } from "@/domain/factory";
import { addGoal, addSeason, finishRun, logUnits, removeGoal, removeRun, reopen, setHoursOn, startRun, toggleGoal, updateRun } from "@/domain/mutations";
import { achievementCount, completion, currentRun, estimateMins, isComplete100, lastFinished, nextLesson, playTimes, progressOf } from "@/domain/progress";

const DAY = "2026-06-10";

describe("dates", () => {
  it("count days across months, leap years and clock changes", () => {
    expect([addDays("2028-02-28", 1), addDays("2026-01-01", -1), daysBetween("2026-03-01", "2026-11-30")]).toEqual(["2028-02-29", "2025-12-31", 274]);
    expect(["2026-01-01", "2026-06-30", "2026-07-01", "2026-12-31"].map(quarterOf)).toEqual(["Q1", "Q2", "Q3", "Q4"]);
  });
});

describe("courses", () => {
  const course = makeItem({ kind: "course", title: "6.824", totalUnits: 2, minsPerUnit: 80, lessonTitles: { "1": "MapReduce" } });
  it("know the next lesson, and that there is none after the last", () => {
    expect(nextLesson(course)).toEqual({ number: 1, title: "MapReduce" });
    const one = logUnits(1, DAY)(course);
    expect([nextLesson(one)?.number, currentRun(one)?.timeMins, one.status]).toEqual([2, 80, "active"]);
    const done = logUnits(1, DAY)(one);
    expect([nextLesson(done), done.status]).toEqual([null, "active"]);
    expect(nextLesson(makeItem({ kind: "game", title: "x" }))).toBeNull();
  });
});

describe("runs", () => {
  const twice = makeItem({ kind: "book_fiction", title: "x", status: "finished", runs: [makeRun({ number: 1, finishedAt: "2025-01-01" }), makeRun({ number: 2, finishedAt: "2026-01-01" })] });
  it("reopen, change and go away one at a time", () => {
    expect(reopen(twice)).toMatchObject({ status: "active" });
    expect(currentRun(reopen(twice))?.finishedAt).toBeNull();
    expect(updateRun(twice.runs[0]!.id, { notes: "hi" })(twice).runs.map((r) => r.notes)).toEqual(["hi", ""]);
    const none = twice.runs.reduce((i, r) => removeRun(r.id)(i), twice);
    expect([none.status, lastFinished(none), lastFinished(twice)]).toEqual(["queued", null, "2026-01-01"]);
    expect(reopen(none).status).toBe("queued");
  });
  it("count time, never below zero", () => {
    const game = startRun(DAY)(makeItem({ kind: "game", title: "x" }));
    const both = setHoursOn("Switch 2", 120, DAY)(setHoursOn("PS5", 60, DAY)({ ...game, platform: "PS5" }));
    expect(playTimes(both)).toEqual([{ platform: "PS5", mins: 60 }, { platform: "Switch 2", mins: 120 }]);
    const later = setHoursOn("Switch 2", 90, DAY)(finishRun(DAY)(both));
    expect(later).toMatchObject({ status: "finished", runs: [{ timeMins: 150 }] });
    expect(playTimes(setHoursOn("Switch 2", 0, DAY)(later))).toEqual([{ platform: "PS5", mins: 60 }]);
    expect(estimateMins(makeItem({ kind: "manga", title: "x" }), 3)).toBe(21);
  });
});

describe("goals", () => {
  it("come and go, and take the 100% with them", () => {
    const one = addGoal("a", DAY)(makeItem({ kind: "game", title: "x" }));
    const done = toggleGoal(one.checklist[0]!.id, DAY)(one);
    expect(isComplete100(done)).toBe(true);
    const two = addGoal("b", DAY)(done);
    expect([isComplete100(two), completion(two)?.percent]).toEqual([false, 50]);
    expect(isComplete100(removeGoal(two.checklist[1]!.id, DAY)(two))).toBe(true);
  });
  it("trust the platform's totals over a partial list", () => {
    const game = makeItem({ kind: "game", title: "x", achievementTotals: { unlocked: 30, total: 40 } });
    expect([achievementCount(game), progressOf(game)?.unit]).toEqual([{ unlocked: 30, total: 40 }, "achievements"]);
  });
});

describe("shows and films", () => {
  it("leave known episodes alone when a season is written in again", () => {
    const show = addSeason(1, 2, 40)(makeItem({ kind: "tv", title: "x" }));
    expect(addSeason(1, 2, 99)(show)).toBe(show);
    expect(addSeason(1, 3, 99)(show).episodes.map((e) => e.mins)).toEqual([40, 40, 99]);
  });
  it("have no progress bar when there is nothing to count", () => {
    expect([progressOf(makeItem({ kind: "movie", title: "x" })), progressOf(makeItem({ kind: "tv", title: "x" }))]).toEqual([null, null]);
  });
});

describe("archive", () => {
  const all = finishedIn(sampleLibrary("2026-12-20"), 2026);
  it("goes month by month, newest first, and loses nothing", () => {
    const months = byMonth(all);
    expect(months.map((m) => m.month)).toEqual([...months.map((m) => m.month)].sort().reverse());
    expect(months.flatMap((m) => m.entries)).toHaveLength(all.length);
  });
  it.each([
    [{ favorites: true }, (e: (typeof all)[number]) => e.item.favorite],
    [{ category: "books" as const }, (e: (typeof all)[number]) => e.item.kind.startsWith("book")],
    [{ person: "Lucas" }, (e: (typeof all)[number]) => e.run.watchedWith.includes("Lucas")],
    [{ platform: "Switch 1" as const }, (e: (typeof all)[number]) => e.item.platform === "Switch 1" || e.item.alsoOn.some((o) => o.platform === "Switch 1")],
    [{ format: "Ebook" as const }, (e: (typeof all)[number]) => e.item.format === "Ebook"],
  ])("narrows by %j", (filter, keep) => {
    const found = all.filter(matches({ category: "all", favorites: false, ...filter }));
    expect(found).toEqual(all.filter(keep));
    expect(found.length).toBeGreaterThan(0);
  });
});
