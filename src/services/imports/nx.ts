import { z } from "zod";
import { finishRun } from "@/domain/mutations";
import { addDays, toIso } from "@/domain/dates";
import { makeItem, makeRun } from "@/domain/factory";
import { isGame } from "@/domain/kinds";
import { finishedByConsole, isComplete100, isOn, minsOn, totalMins } from "@/domain/progress";
import { normalizeTitle } from "@/domain/text";
import type { IsoDate, Library, MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { ReadableError } from "@/i18n/errors";

/**
 * NX Activity Log exports (Switch 1). The app writes one block per console user, each with a
 * `titles` list; only the fields used here are checked, so extra ones in newer versions are fine.
 */
const titleSchema = z.object({
  id: z.union([z.string(), z.number()]).transform(String),
  name: z.string().min(1),
  summary: z.object({
    /** Seconds. */
    playtime: z.number().nonnegative(),
    firstPlayed: z.number().nonnegative().optional(),
    lastPlayed: z.number().nonnegative().optional(),
    launches: z.number().nonnegative().optional(),
  }),
});
const exportSchema = z.object({ users: z.array(z.object({ titles: z.array(z.unknown()) })).min(1) });

export interface NxTitle {
  id: string;
  name: string;
  mins: number;
  firstPlayed: IsoDate | null;
  lastPlayed: IsoDate | null;
}
export interface NxMatch {
  title: NxTitle;
  item: MediaItem | null;
  /** Minutes this import would add. */
  addedMins: number;
}

const fromUnix = (seconds: number | undefined): IsoDate | null => (seconds ? toIso(new Date(seconds * 1000)) : null);

export function parseNxLog(text: string): NxTitle[] {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new ReadableError(t().imports.notJson);
  }
  const parsed = exportSchema.safeParse(json);
  if (!parsed.success) throw new ReadableError(t().imports.notNx);
  const titles = new Map<string, NxTitle>();
  for (const raw of parsed.data.users.flatMap((u) => u.titles)) {
    const title = titleSchema.safeParse(raw);
    if (!title.success) continue;
    const { id, name, summary } = title.data;
    const mins = Math.round(summary.playtime / 60);
    const first = fromUnix(summary.firstPlayed);
    const last = fromUnix(summary.lastPlayed);
    const known = titles.get(id);
    titles.set(id, {
      id,
      name,
      mins: mins + (known?.mins ?? 0),
      firstPlayed: known?.firstPlayed && (!first || known.firstPlayed < first) ? known.firstPlayed : first,
      lastPlayed: known?.lastPlayed && (!last || known.lastPlayed > last) ? known.lastPlayed : last,
    });
  }
  if (!titles.size) throw new ReadableError(t().imports.noTitles);
  return [...titles.values()].sort((a, b) => b.mins - a.mins);
}

export function matchNxTitles(titles: NxTitle[], library: Library): NxMatch[] {
  // The one on this console first, then the same game somewhere else.
  const games = library.items.filter(isGame).sort((a, b) => Number(isOn(b, "Switch 1")) - Number(isOn(a, "Switch 1")));
  return titles.map((title) => {
    const item =
      games.find((g) => g.source === "nx" && g.externalId === title.id) ?? games.find((g) => normalizeTitle(g.title) === normalizeTitle(title.name)) ?? null;
    return { title, item, addedMins: Math.max(0, title.mins - (item ? minsOn(item, "Switch 1") : 0)) };
  });
}

/** A game not touched for longer than this is not one you are playing. */
const RECENT_DAYS = 60;
/** An old game with less than this was only tried. */
const TRIED_MINS = 120;

/** The console cannot say whether a game was finished. One left alone for a while counts as finished on its last day, or as put down if it was barely played, until you say otherwise. */
const settle = (item: MediaItem, lastPlayed: IsoDate | null, now: IsoDate): MediaItem => {
  if (lastPlayed === null || lastPlayed >= addDays(now, -RECENT_DAYS)) return { ...item, status: "active", runs: item.runs.map((r, i) => (i === item.runs.length - 1 ? { ...r, finishedAt: null } : r)) };
  if (totalMins(item) < TRIED_MINS) return { ...item, status: "dropped" };
  // Old games stay off the 100% page: they are done with, not in progress.
  const done = finishRun(lastPlayed)(item);
  return { ...done, goal100: isComplete100(item) ? item.goal100 : false, runs: done.runs.map((r, i) => (i === done.runs.length - 1 ? { ...r, lastAt: lastPlayed } : r)) };
};

/** Tops up the latest run to the console's own total. Never lowers a number you already have. */
export function applyNxMatch({ title, item, addedMins }: NxMatch, now: IsoDate): MediaItem {
  if (!item) {
    const added = makeItem({
      kind: "game",
      title: title.name,
      platform: "Switch 1",
      source: "nx",
      externalId: title.id,
      status: "active",
      runs: [makeRun({ startedAt: title.firstPlayed ?? title.lastPlayed, lastAt: title.lastPlayed, timeMins: title.mins })],
    });
    return settle(added, title.lastPlayed, now);
  }
  // A game you marked yourself keeps its place. One still waiting, only tried, or finished only by this import, is looked at again.
  const recent = title.lastPlayed !== null && title.lastPlayed >= addDays(now, -RECENT_DAYS);
  const open = item.status === "queued" || finishedByConsole(item) || (item.status === "dropped" && (recent || totalMins(item) < TRIED_MINS));
  const runs = item.runs.length ? item.runs : [makeRun({ startedAt: title.firstPlayed })];
  const elsewhere = item.platform !== null && item.platform !== "Switch 1";
  const updated = {
    ...item,
    ...(elsewhere
      ? { alsoOn: [...item.alsoOn.filter((o) => o.platform !== "Switch 1"), { platform: "Switch 1" as const, mins: Math.max(title.mins, minsOn(item, "Switch 1")) }] }
      : { platform: "Switch 1" as const, source: item.source === "manual" ? ("nx" as const) : item.source, externalId: item.externalId ?? title.id }),
    runs: runs.map((r, i) => (i === runs.length - 1 ? { ...r, finishedAt: open ? null : r.finishedAt, timeMins: r.timeMins + addedMins, lastAt: open || !r.finishedAt ? (title.lastPlayed ?? r.lastAt) : null } : r)),
  };
  return open ? settle({ ...updated, status: "active" }, title.lastPlayed, now) : updated;
}
