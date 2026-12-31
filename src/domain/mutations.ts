import { makeRun, newId } from "./factory";
import { isBook, isCourse, isManual, isMovie, isSeries } from "./kinds";
import { completion, currentRun, estimateMins, hasAired, copiesOf, minsOn, openRun, placeUnit, progressOf } from "./progress";
import type { Copy, IsoDate, MediaItem, Platform, Run } from "./types";

/** Pure edits: every function takes an item and returns a new one. The store stamps `updatedAt`. */
export type ItemEdit = (item: MediaItem) => MediaItem;

const replaceRun = (item: MediaItem, run: Run): MediaItem => ({ ...item, runs: item.runs.map((r) => (r.id === run.id ? run : r)) });
const nextNumber = (item: MediaItem): number => Math.max(0, ...item.runs.map((r) => r.number)) + 1;

export const toggleFavorite: ItemEdit = (item) => ({ ...item, favorite: !item.favorite });

export const togglePin: ItemEdit = (item) => ({ ...item, pinned: !item.pinned });

/** Out of the way for now, or back in line. */
export const toggleLater: ItemEdit = (item) => ({ ...item, later: !item.later, pinned: false, endless: false });

/** Moves a dropped or queued title straight to paused. */
export const pauseItem =
  (date: IsoDate): ItemEdit =>
  (item) => ({ ...startRun(date)(item), later: true, pinned: false, endless: false });

/** Marks a game as ongoing/endless (e.g. Just Dance, Mario Kart) or turns it back into a normal playthrough. */
export const toggleEndless =
  (date: IsoDate): ItemEdit =>
  (item) =>
    item.endless
      ? { ...item, endless: false }
      : { ...startRun(date)(item), status: "active", later: false, pinned: false, endless: true };

/** Opens a run: the first one, or a re-read, re-watch or replay. */
export const startRun =
  (date: IsoDate): ItemEdit =>
  (item) =>
    openRun(item)
      ? { ...item, status: "active", later: false }
      : { ...item, status: "active", later: false, runs: [...item.runs, makeRun({ number: nextNumber(item), startedAt: date, edition: item.edition })] };

const withOpenRun = (item: MediaItem, date: IsoDate): { item: MediaItem; run: Run } => {
  const started = startRun(date)(item);
  const run = currentRun(started);
  if (!run) throw new Error("startRun always leaves a run");
  return { item: started, run };
};

export const finishRun =
  (date: IsoDate): ItemEdit =>
  (original) => {
    const { item, run } = withOpenRun(original, date);
    const timeMins = isMovie(item) && !run.timeMins ? (item.minsPerUnit ?? 0) : placeUnit(item) === "minutes" ? (item.audioMins ?? run.timeMins) : run.timeMins;
    const progress = isMovie(item) ? 1 : isSeries(item) || (isManual(item) && run.progress > 0) ? run.progress : (item.totalUnits ?? run.progress);
    const startedAt = run.startedAt && run.startedAt > date ? date : run.startedAt;
    return { ...replaceRun(item, { ...run, startedAt, finishedAt: date, lastAt: null, progress, timeMins }), status: "finished", pinned: false, endless: false };
  };

export const reopen: ItemEdit = (item) => {
  const run = currentRun(item);
  return run ? { ...replaceRun(item, { ...run, finishedAt: null }), status: "active" } : { ...item, status: "queued" };
};

/** Moves a title back to the queue, dropping an empty run if it was only started or finished by mistake. */
export const unstart: ItemEdit = (item) => {
  const latest = currentRun(item);
  const cleared = latest && item.status === "finished" ? replaceRun(item, { ...latest, finishedAt: null }) : item;
  const run = openRun(cleared);
  const empty = run && run.timeMins === 0 && !run.watched.length && !run.notes.trim() && (item.status === "finished" || run.progress === 0);
  const runs = empty ? cleared.runs.filter((r) => r.id !== run.id) : cleared.runs;
  return { ...cleared, runs, status: "queued", later: false, pinned: false, endless: false, ...(item.kind === "game" ? { goal100: null } : {}) };
};

/** Marks a title as dropped, clearing an accidental finish date if it was marked finished. */
export const dropItem: ItemEdit = (item) => {
  const latest = currentRun(item);
  const cleared = latest && item.status === "finished" ? replaceRun(item, { ...latest, finishedAt: null }) : item;
  return { ...cleared, status: "dropped", later: false, pinned: false, endless: false, ...(item.kind === "game" ? { goal100: null } : {}) };
};

/** The import took it for finished, but it is still going. It aims for 100% again like any other. */
export const stillPlaying: ItemEdit = (item) => ({ ...reopen(item), goal100: null });

/** An old game was finished after all, on the last day the console saw it. Like the others it brings, it stays off the 100% page. */
export const finishedBack =
  (date: IsoDate): ItemEdit =>
  (item) => ({ ...finishRun(date)(item), goal100: false });

/** Adds pages, chapters or lessons. Reaching the end finishes the run, except in a course. */
export const logUnits =
  (units: number, date: IsoDate, mins?: number): ItemEdit =>
  (original) => {
    const { item, run } = withOpenRun(original, date);
    const progress = Math.max(0, item.totalUnits ? Math.min(item.totalUnits, run.progress + units) : run.progress + units);
    const added = progress - run.progress;
    const timeMins = Math.max(0, run.timeMins + (mins ?? (added > 0 ? estimateMins(item, added) : isCourse(item) ? -estimateMins(item, -added) : 0)));
    const updated = replaceRun(item, { ...run, progress, percent: null, timeMins });
    // More lessons may come, so a course ends when you say so.
    return item.totalUnits && progress >= item.totalUnits && !isCourse(item) ? finishRun(date)(updated) : updated;
  };

/** "I am on page 80 now", forwards or back. */
export const reachUnit =
  (place: number, date: IsoDate): ItemEdit =>
  (item) =>
    logUnits(place - (openRun(item)?.progress ?? 0), date)(item);

/** A page past the end means your edition is longer than the one shelf knew. Its real length is asked for, or left unknown. */
export const reachUnitIn =
  (place: number, total: number | null, date: IsoDate): ItemEdit =>
  (item) =>
    reachUnit(place, date)(item.totalUnits !== null && place > item.totalUnits ? { ...item, totalUnits: total && Math.max(total, place) } : item);

/** "Kindle says 35%". Pages follow when the book's length is known, so the year's page count stays right. */
export const reachPercent =
  (place: number, date: IsoDate): ItemEdit =>
  (original) => {
    const { item, run } = withOpenRun(original, date);
    const percent = Math.max(0, Math.min(100, Math.round(place)));
    const progress = item.totalUnits ? Math.round((item.totalUnits * percent) / 100) : run.progress;
    const timeMins = run.timeMins + estimateMins(item, Math.max(0, progress - run.progress));
    const updated = replaceRun(item, { ...run, percent, progress, timeMins });
    return percent === 100 ? finishRun(date)(updated) : updated;
  };

/** "I am 3h 20m in": the time spent on an audiobook is also the place in it. */
export const reachMinute =
  (place: number, date: IsoDate): ItemEdit =>
  (original) => {
    const { item, run } = withOpenRun(original, date);
    const length = item.audioMins;
    const timeMins = Math.max(0, length ? Math.min(length, place) : place);
    const progress = length && item.totalUnits ? Math.round((item.totalUnits * timeMins) / length) : run.progress;
    const updated = replaceRun(item, { ...run, percent: null, progress, timeMins });
    return length && timeMins >= length ? finishRun(date)(updated) : updated;
  };

/** Goes on in another copy, from the same part of the book. The old copy stays listed. */
export const switchCopy =
  ({ format, edition }: Copy): ItemEdit =>
  (item) => {
    if (format === item.format && edition === item.edition) return item;
    const run = openRun(item);
    const named = run ? replaceRun(item, { ...run, edition }) : item;
    const moved = { ...named, format, edition, alsoIn: copiesOf(item).filter((c) => c.format !== format || c.edition !== edition) };
    if (format === item.format) return moved;
    const place = progressOf(item);
    if (!run || !isBook(item) || !place?.total) return moved;
    const part = Math.min(1, place.done / place.total);
    const progress = item.totalUnits && placeUnit(item) !== "pages" ? Math.round(part * item.totalUnits) : run.progress;
    // An audiobook's place is its time, so that is where the clock goes.
    const timeMins = format === "Audiobook" && item.audioMins ? Math.round(part * item.audioMins) : run.timeMins;
    return replaceRun(moved, { ...run, edition, progress, timeMins, percent: format === "Ebook" ? Math.round(part * 100) : null });
  };

/** The time a game has on one platform in all, as its console says. The others keep theirs. It does not start a finished game again. */
export const setHoursOn =
  (platform: Platform, mins: number, date: IsoDate): ItemEdit =>
  (original) => {
    const known = original.platform ? original : { ...original, platform };
    const item = currentRun(known) ? known : startRun(date)(known);
    const run = currentRun(item)!;
    const timeMins = Math.max(0, run.timeMins + mins - minsOn(item, platform));
    const main = platform === item.platform;
    const others = item.alsoOn.filter((o) => o.platform !== platform);
    return { ...replaceRun(item, { ...run, timeMins, lastAt: run.lastAt && !run.finishedAt ? date : run.lastAt }), alsoOn: main || !mins ? others : [...others, { platform, mins }] };
  };

/** Checks or unchecks an episode in the latest run. Seeing them all finishes the run. */
export const toggleEpisode =
  (episodeId: string, date: IsoDate): ItemEdit =>
  (original) => {
    const episode = original.episodes.find((e) => e.id === episodeId);
    if (!episode) return original;
    const latest = currentRun(original);
    if (latest?.watched.some((w) => w.episodeId === episodeId)) {
      const watched = latest.watched.filter((w) => w.episodeId !== episodeId);
      const run = { ...latest, watched, progress: watched.length, finishedAt: null, timeMins: Math.max(0, latest.timeMins - episode.mins) };
      return { ...replaceRun(original, run), status: "active" };
    }
    const { item, run } = withOpenRun(original, date);
    const watched = [...run.watched, { episodeId, at: date }];
    const updated = replaceRun(item, { ...run, watched, progress: watched.length, timeMins: run.timeMins + episode.mins });
    return watched.length >= item.episodes.length ? finishRun(date)(updated) : updated;
  };

/** Over before it got here, on a day you may not remember. A show has every episode aired by `now` ticked, and goes on if more are to come. */
export const doneBefore =
  (date: IsoDate | null, now: IsoDate): ItemEdit =>
  (item) => {
    const seen = item.episodes.filter((e) => hasAired(e, now));
    const run = makeRun({ finishedAt: date, progress: isSeries(item) ? seen.length : (item.totalUnits ?? 0), watched: seen.map((e) => ({ episodeId: e.id, at: date })), timeMins: seen.reduce((sum, e) => sum + e.mins, 0) });
    return seen.length < item.episodes.length ? { ...item, status: "active", runs: [{ ...run, startedAt: date, finishedAt: null }] } : { ...item, status: "finished", runs: [run] };
  };

/** Remembered later: when something already finished was finished. */
export const datedFinish =
  (date: IsoDate, now: IsoDate): ItemEdit =>
  (item) => {
    const last = item.runs.at(-1);
    return last ? updateRun(last.id, { finishedAt: date })(item) : doneBefore(date, now)(item);
  };

/** Logs one viewing of a movie, start to end on the same day. */
export const logViewing =
  (viewing: Partial<Run> & { finishedAt: IsoDate }): ItemEdit =>
  (item) => ({
    ...item,
    status: "finished",
    runs: [
      ...item.runs.filter((r) => r.finishedAt),
      makeRun({ number: nextNumber({ ...item, runs: item.runs.filter((r) => r.finishedAt) }), progress: 1, timeMins: item.minsPerUnit ?? 0, startedAt: viewing.finishedAt, watchedWith: item.withWhom, ...viewing }),
    ],
  });

export const updateRun =
  (runId: string, patch: Partial<Omit<Run, "id">>): ItemEdit =>
  (item) => ({ ...item, runs: item.runs.map((r) => (r.id === runId ? { ...r, ...patch } : r)) });

export const removeRun =
  (runId: string): ItemEdit =>
  (item) => {
    const runs = item.runs.filter((r) => r.id !== runId).map((r, i) => ({ ...r, number: i + 1 }));
    const last = runs.at(-1);
    return { ...item, runs, status: !last ? "queued" : last.finishedAt ? "finished" : "active" };
  };

/** Keeps the 100% date in step with the checklist or achievements. */
export const settleCompletion =
  (date: IsoDate): ItemEdit =>
  (item) => {
    if (item.kind !== "game") return item;
    const full = completion(item)?.percent === 100;
    if (full && !item.completedAt) return { ...item, completedAt: date };
    if (!full && item.completedAt && completion(item)) return { ...item, completedAt: null };
    return item;
  };

export const toggleGoal =
  (goalId: string, date: IsoDate): ItemEdit =>
  (item) =>
    settleCompletion(date)({ ...item, checklist: item.checklist.map((c) => (c.id === goalId ? { ...c, done: !c.done } : c)) });

/** Ticked by hand. The next Steam sync has the last word on games that come from there. */
export const toggleAchievement =
  (id: string, date: IsoDate): ItemEdit =>
  (item) => {
    const found = item.achievements.find((a) => a.id === id);
    if (!found) return item;
    const unlocked = !found.unlocked;
    const totals = item.achievementTotals;
    return settleCompletion(date)({
      ...item,
      achievements: item.achievements.map((a) => (a.id === id ? { ...a, unlocked, unlockedAt: unlocked ? date : null } : a)),
      achievementTotals: totals && { ...totals, unlocked: Math.max(0, Math.min(totals.total, totals.unlocked + (unlocked ? 1 : -1))) },
    });
  };

export const addGoal =
  (label: string, date: IsoDate): ItemEdit =>
  (item) =>
    settleCompletion(date)({ ...item, checklist: [...item.checklist, { id: newId(), label, done: false }] });

export const removeGoal =
  (goalId: string, date: IsoDate): ItemEdit =>
  (item) =>
    settleCompletion(date)({ ...item, checklist: item.checklist.filter((c) => c.id !== goalId) });

/** Writes in a season by hand, for shows no catalogue filled in. Known episodes are left alone. */
export const addSeason =
  (season: number, count: number, mins: number): ItemEdit =>
  (item) => {
    const known = new Set(item.episodes.map((e) => e.id));
    const added = Array.from({ length: count }, (_, i) => ({ id: `s${season}e${i + 1}`, season, number: i + 1, title: "", mins, airDate: null })).filter(
      (e) => !known.has(e.id),
    );
    if (!added.length) return item;
    const episodes = [...item.episodes, ...added].sort((a, b) => a.season - b.season || a.number - b.number);
    return { ...item, episodes, status: item.status === "finished" ? "active" : item.status };
  };
