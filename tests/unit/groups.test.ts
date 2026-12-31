import { expect, test } from "vitest";
import { makeItem } from "@/domain/factory";
import { byPause, byShow, byYear, type Group } from "@/domain/groups";
import { lastFinished } from "@/domain/progress";
import { startRun, toggleLater } from "@/domain/mutations";
import { makeRun } from "@/domain/factory";
import type { MediaItem } from "@/domain/types";

const names = (groups: Group[]): Record<string, string[]> => Object.fromEntries(groups.map((g) => [` ${g.name}`, g.items.map((i) => i.title)]));
const seen = (title: string, finishedAt: string | null, favorite = false): MediaItem => makeItem({ kind: "movie", title, favorite, status: "finished", runs: [makeRun({ finishedAt })] });

test("favourites lead, then the years from the latest, and what has no date comes last", () => {
  const groups = byYear([seen("Old", "2019-03-01"), seen("Loved", "2020-01-01", true), seen("New", "2026-02-01"), seen("Someday", null)], lastFinished);
  expect(groups.map((g) => g.name)).toEqual(["favorites", 2026, 2019, "undated"]);
  expect(names(groups)).toMatchObject({ " favorites": ["Loved"], " 2019": ["Old"], " undated": ["Someday"] });
});

test("a show waits under its own name when paused, or when there is nothing left to watch", () => {
  const episode = { id: "s1e1", season: 1, number: 1, title: "", mins: 40, airDate: "2020-01-01" };
  const show = (title: string, watched: boolean): MediaItem =>
    makeItem({ kind: "tv", title, status: "active", episodes: [episode], runs: [makeRun({ watched: watched ? [{ episodeId: "s1e1", at: "2020-01-02" }] : [] })] });
  const groups = byShow([show("Tonight", false), show("Next year", true), toggleLater(show("Not now", false)), { ...show("Next week", false), episodes: [{ ...episode, airDate: "2026-01-08" }] }], "2026-01-01");
  expect(names(groups)).toEqual({ " watching": ["Tonight"], " returning": ["Next year", "Next week"], " pausedShows": ["Not now"] });
});

test("going on with something takes it out of the paused ones", () => {
  const book = toggleLater(makeItem({ kind: "book_fiction", title: "Emma", status: "active", runs: [makeRun()] }));
  expect(names(byPause([book]))).toEqual({ " paused": ["Emma"] });
  expect(names(byPause([startRun("2026-01-01")(book)]))).toEqual({ " now": ["Emma"] });
});
