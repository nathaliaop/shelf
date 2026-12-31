import { describe, expect, it } from "vitest";
import { sampleLibrary } from "@/data/sample";
import { finishedIn, knownYears, matches, perfectIn, planYears } from "@/domain/archive";
import { origins } from "@/domain/origins";
import { emptyLibrary, makeItem, makeRun } from "@/domain/factory";
import { comingQuarters, makePlanItem, plannable, planEntries, quarterOrder, rollOver } from "@/domain/plan";
import { librarySchema } from "@/domain/schema";
import { lifetimeStats, yearStats } from "@/domain/stats";
import { durationSpan, itemMonths, runMonths, sumMins } from "@/domain/time";
import type { MediaItem } from "@/domain/types";

const NOW = "2026-12-20";
const sample = sampleLibrary(NOW);

describe("time", () => {
  it("spreads minutes over the days of a run, across years", () => {
    const run = makeRun({ startedAt: "2025-12-22", finishedAt: "2026-01-10", timeMins: 200 });
    const item = makeItem({ kind: "book_fiction", title: "x", runs: [run] });
    expect(runMonths(item, run, 2025, NOW)[11]).toBeCloseTo(100);
    expect(runMonths(item, run, 2026, NOW)[0]).toBeCloseTo(100);
  });
  it("puts episodes on the day they were watched", () => {
    const run = makeRun({ startedAt: "2026-01-01", timeMins: 50, watched: [{ episodeId: "s1e1", at: "2026-05-05" }] });
    const item = makeItem({ kind: "tv", title: "x", episodes: [{ id: "s1e1", season: 1, number: 1, title: "", mins: 50, airDate: null }], runs: [run] });
    expect(runMonths(item, run, 2026, NOW)[4]).toBe(50);
  });
});

describe("stats on the sample shelf", () => {
  const stats = yearStats(sample, 2026, NOW);
  it("is a valid library", () => {
    expect(librarySchema.safeParse(sample).success).toBe(true);
  });
  it("matches the planned numbers", () => {
    // Six with the two technical ones, which are study.
    expect(stats.books.finished).toBe(4);
    expect(stats.manuals.finished).toBe(2);
    expect(stats.movies.watches).toBe(7);
    expect(stats.movies.theater).toBe(4);
    expect(stats.games.perfect).toHaveLength(3);
    // Hades II is on the Deck and a computer, Stardew Valley on Steam and the Switch: two platforms each, counted once.
    expect(stats.games.platforms.reduce((s, p) => s + p.games, 0)).toBe(stats.games.played + 2);
    expect(stats.games.platforms.reduce((s, p) => s + p.mins, 0)).toBe(stats.games.mins);
    expect(stats.games.finished).toBe(5);
  });
  it("adds up, and leaves courses out of the total", () => {
    expect(stats.groups.reduce((s, g) => s + g.mins, 0)).toBeCloseTo(stats.totalMins);
    expect(sumMins(stats.months.all)).toBeCloseTo(stats.totalMins);
    const course = makeItem({ kind: "course", title: "x", runs: [makeRun({ startedAt: "2026-01-02", timeMins: 90 })] });
    const more = yearStats({ ...sample, items: [...sample.items, course] }, 2026, NOW);
    expect(more.courses.mins).toBeCloseTo(90);
    expect(more.totalMins).toBeCloseTo(stats.totalMins);
  });
  it("counts technical books as study, not among the books read", () => {
    const manual = makeItem({ kind: "book_technical", title: "x", totalUnits: 500, status: "finished", runs: [makeRun({ startedAt: "2026-01-02", finishedAt: "2026-02-02", progress: 40, timeMins: 90 })] });
    const more = yearStats({ ...sample, items: [...sample.items, manual] }, 2026, NOW);
    expect(more).toMatchObject({ totalMins: stats.totalMins, books: { finished: stats.books.finished, pages: stats.books.pages } });
    expect(more.manuals.finished).toBe(stats.manuals.finished + 1);
    expect(more.manuals.mins).toBeCloseTo(stats.manuals.mins + 90);
  });
  it("opens an archive with as many titles as the number said", () => {
    const seen = finishedIn(sample, 2026).filter(matches({ category: "all", favorites: false, location: "theater" }));
    expect(seen).toHaveLength(stats.movies.theater);
  });
});

describe("where titles come from", () => {
  const finished = finishedIn(sample, 2026);
  it("splits each shelf between home, the US and elsewhere", () => {
    const { rows, countries } = origins(finished, "BR");
    expect(rows.map((r) => r.shelf)).toEqual(["books", "movies", "shows", "games"]);
    expect(rows[1]?.origins.map((o) => o.origin)).toEqual(["BR", "US", "JP"]);
    for (const row of rows) {
      const total = row.origins.reduce((s, o) => s + o.count, row.unknown);
      expect(total).toBe(finished.filter((e) => row.kinds.includes(e.item.kind)).length);
      for (const o of row.origins) expect(finished.filter(matches({ category: "all", favorites: false, kinds: row.kinds, countries: o.countries }))).toHaveLength(o.count);
    }
    expect(countries.find((c) => c.country === "BR")?.count).toBe(1);
  });
  it("has no separate US part for an American diary, and says what it cannot place", () => {
    expect(origins(finished, "US").named.filter((c) => c === "US")).toHaveLength(1);
    const lost = makeItem({ kind: "tv", title: "x", runs: [makeRun({ finishedAt: "2026-01-01" })] });
    const known = { ...lost, id: "y", country: "FR" };
    const library = { ...emptyLibrary(), items: [lost, known] };
    expect(origins(finishedIn(library, 2026), "BR").rows[0]).toMatchObject({ unknown: 1, origins: [{ origin: "FR", count: 1 }] });
  });
});

describe("plan", () => {
  const item = makeItem({ kind: "book_fiction", title: "x" });
  it("starts from the current quarter", () => {
    expect(quarterOrder(2026, "2026-05-05")).toEqual(["Q2", "Q1", "Q3", "Q4"]);
    expect(comingQuarters("2026-12-30").map((q) => `${q.quarter} ${q.year}`)).toEqual(["Q4 2026", "Q1 2027", "Q2 2027", "Q3 2027", "Q4 2027"]);
  });
  it("ticks itself when the title is finished that year only", () => {
    const done = { ...item, runs: [makeRun({ finishedAt: "2025-02-02" })] };
    const library = { ...emptyLibrary(), items: [done], plan: [makePlanItem(item.id, 2025, "Q1"), makePlanItem(item.id, 2026, "Q1")] };
    expect(planEntries(library, 2025)[0]?.done).toBe(true);
    expect(planEntries(library, 2026)[0]?.done).toBe(false);
  });
  it("ticks a game when it is finished, with or without 100%", () => {
    const game = (patch: Partial<MediaItem>) => planEntries({ ...emptyLibrary(), items: [makeItem({ id: "g", kind: "game", title: "Tunic", ...patch })], plan: [makePlanItem("g", 2026, "Q1")] }, 2026)[0]?.done;
    expect(game({ status: "active", runs: [makeRun({ startedAt: "2026-01-01" })] })).toBe(false);
    expect(game({ status: "finished", runs: [makeRun({ finishedAt: "2026-02-02" })] })).toBe(true);
    expect(game({ completedAt: "2026-02-02" })).toBe(true);
    expect(game({ completedAt: "2025-02-02" })).toBe(false);
  });
  it("rolls titles over once, remembering where they came from", () => {
    const old = makePlanItem(item.id, 2026, "Q2");
    const library = { ...emptyLibrary(), items: [item], plan: [old] };
    const rolled = rollOver(library, 2026, { [old.id]: "Q1" });
    expect(rolled.plan).toHaveLength(2);
    expect(planEntries(rolled, 2026)[0]).toMatchObject({ done: false, movedTo: 2027 });
    expect(planEntries(rolled, 2027)[0]?.movedTo).toBeNull();
    expect(rolled.plan[1]).toMatchObject({ year: 2027, quarter: "Q1", rolledFrom: 2026 });
    expect(rollOver(library, 2026, { [old.id]: "drop" }).plan).toHaveLength(0);
  });
  it("lists years newest first, always with this one and the next", () => {
    expect(knownYears(emptyLibrary(), NOW)).toEqual([2026]);
    const future = makeItem({ kind: "game", title: "Clock", runs: [makeRun({ startedAt: "2048-08-02" })] });
    expect(knownYears({ ...emptyLibrary(), items: [future] }, NOW)).toEqual([2026]);
    expect(planYears(emptyLibrary(), NOW)).toEqual([2027, 2026]);
    expect(planYears({ ...emptyLibrary(), plan: [makePlanItem("x", 2024, "Q1")] }, NOW)).toEqual([2027, 2026, 2024]);
  });
});

it("a book from another app counts its hours by its pages, in the month it was finished", () => {
  const book = makeItem({ kind: "book_fiction", title: "Brought in", status: "finished", totalUnits: 200, runs: [makeRun({ finishedAt: "2026-04-10", progress: 200 })] });
  const months = itemMonths(book, 2026, "2026-12-31");
  expect([months[3]! > 60, sumMins(months) === months[3]]).toEqual([true, true]);
  expect(sumMins(itemMonths({ ...book, runs: [makeRun({ finishedAt: "2026-04-10", progress: 200, timeMins: 90 })] }, 2026, "2026-12-31"))).toBe(90);
});

it("the seal opens the same games it counts", () => {
  const stats = yearStats(sample, 2026, NOW);
  expect(perfectIn(sample, 2026).map((e) => e.item.id).sort()).toEqual(stats.games.perfect.map((g) => g.id).sort());
});

it("the biggest countries have a color of their own, and only the small ones share one", () => {
  const from = (country: string, times: number) => Array.from({ length: times }, () => makeItem({ kind: "movie", title: country, country, status: "finished", runs: [makeRun({ finishedAt: "2026-03-01" })] }));
  const library = { ...emptyLibrary(), items: [...from("FR", 4), ...from("GB", 3), ...from("SE", 2), ...from("BE", 1), ...from("CO", 1)] };
  expect(origins(finishedIn(library, 2026), "BR").rows[0]?.origins).toEqual([
    { origin: "FR", count: 4, countries: ["FR"] },
    { origin: "GB", count: 3, countries: ["GB"] },
    { origin: "SE", count: 2, countries: ["SE"] },
    { origin: null, count: 2, countries: ["BE", "CO"] },
  ]);
});

it("the plan offers what you are in the middle of first, taking turns between kinds, and not what is there already", () => {
  const of = (kind: "game" | "book_fiction", title: string, status: "active" | "queued" | "finished") => makeItem({ kind, title, status, updatedAt: "2026-01-01T00:00:00.000Z" });
  const items = [of("game", "G1", "active"), of("game", "G2", "active"), of("game", "G3", "queued"), of("book_fiction", "B1", "active"), of("book_fiction", "B2", "finished"), of("book_fiction", "B3", "queued")];
  const planned = { ...emptyLibrary(), items, plan: [makePlanItem(items[2]!.id, 2026, "Q1")] };
  expect(plannable(planned, 2026).map((i) => i.title)).toEqual(expect.arrayContaining(["G1", "B1", "G2", "B3"]));
  expect(plannable(planned, 2026).map((i) => i.title).slice(2)).toEqual(["G2", "B3"]);
});

describe("lifetime stats and duration span", () => {
  it("breaks minutes into years, months and days, omitting under a full day", () => {
    expect(durationSpan(600)).toEqual({ totalDays: 0, years: 0, months: 0, days: 0 });
    expect(durationSpan(13 * 1440)).toEqual({ totalDays: 13, years: 0, months: 0, days: 13 });
    expect(durationSpan(408 * 1440)).toEqual({ totalDays: 408, years: 1, months: 1, days: 13 });
    expect(durationSpan(362 * 1440)).toEqual({ totalDays: 362, years: 1, months: 0, days: 0 });
  });

  it("aggregates all-time totals across years, splits game platforms, and excludes study", () => {
    const book = makeItem({
      kind: "book_fiction",
      title: "Book",
      country: "BR",
      status: "finished",
      favorite: true,
      totalUnits: 320,
      runs: [makeRun({ finishedAt: "2023-05-01", progress: 320 })],
      highlights: [{ id: "h1", text: "Line", note: "", chapter: "", page: null, at: null, kind: "quote", starred: false, synced: false, edited: false, done: false }],
    });
    const manual = makeItem({
      kind: "book_technical",
      title: "Manual",
      country: "DE",
      status: "finished",
      totalUnits: 500,
      runs: [makeRun({ finishedAt: "2024-01-01", progress: 500, timeMins: 600 })],
    });
    const movie = makeItem({
      kind: "movie",
      title: "Film",
      country: "JP",
      status: "finished",
      minsPerUnit: 120,
      runs: [makeRun({ finishedAt: "2022-07-01" })],
    });
    const show = makeItem({
      kind: "anime_tv",
      title: "Show",
      country: "JP",
      status: "finished",
      episodes: [
        { id: "s1e1", season: 1, number: 1, title: "", mins: 24, airDate: null },
        { id: "s1e2", season: 1, number: 2, title: "", mins: 24, airDate: null },
      ],
      runs: [makeRun({ finishedAt: "2025-01-01", watched: [{ episodeId: "s1e1", at: null }, { episodeId: "s1e2", at: null }] })],
    });
    const game = makeItem({
      kind: "game",
      title: "Hades",
      country: "US",
      status: "finished",
      favorite: true,
      platform: "Steam",
      deckMins: 120,
      alsoOn: [{ platform: "Switch 1", mins: 180 }],
      runs: [makeRun({ finishedAt: "2024-10-10", timeMins: 600 })],
    });
    const stats = lifetimeStats({ ...emptyLibrary(), items: [book, manual, movie, show, game] });
    expect(stats.books).toEqual({ finished: 1, pages: 320, highlights: 1, mins: 0 });
    expect(stats.movies).toEqual({ finished: 1, mins: 120 });
    expect(stats.shows).toEqual({ finished: 1, episodes: 2, mins: 48 });
    expect(stats.games).toMatchObject({ finished: 1, played: 1, mins: 600 });
    expect(stats.games.platforms).toEqual([
      { platform: "Steam", mins: 300, games: 1 },
      { platform: "Switch 1", mins: 180, games: 1 },
      { platform: "Steam Deck", mins: 120, games: 1 },
    ]);
    expect(stats.totalMins).toBe(768);
    expect(stats.totalFinished).toBe(4);
    expect(stats.countries).toBe(3);
    expect(stats.favorites).toBe(2);
    expect(stats.groups.map((g) => g.group)).toEqual(["games", "movies", "tv"]);
  });
});

