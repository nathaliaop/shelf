import { z } from "zod";
import { toIso } from "@/domain/dates";
import { makeItem, makeRun } from "@/domain/factory";
import { isGame } from "@/domain/kinds";
import { finishedByConsole, isOn, minsOn, totalMins } from "@/domain/progress";
import { normalizeTitle } from "@/domain/text";
import type { IsoDate, Library, MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { ReadableError } from "@/i18n/errors";
import { isRecent, settle, TRIED_MINS } from "./settle";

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

const past = (date: IsoDate | null, now: IsoDate): IsoDate | null => (date && date <= now ? date : null);

/** Tops up the latest run to the console's own total. Never lowers a number you already have. */
export function applyNxMatch({ title, item, addedMins }: NxMatch, now: IsoDate): MediaItem {
  const firstPlayed = past(title.firstPlayed, now);
  const lastPlayed = past(title.lastPlayed, now);
  if (!item) {
    const added = makeItem({
      kind: "game",
      title: title.name,
      platform: "Switch 1",
      source: "nx",
      externalId: title.id,
      status: "active",
      runs: [makeRun({ startedAt: firstPlayed ?? lastPlayed, lastAt: lastPlayed, timeMins: title.mins })],
    });
    return settle(added, lastPlayed, now);
  }
  // A game you marked yourself keeps its place. One still waiting, only tried, or finished only by this import, is looked at again.
  const recent = lastPlayed !== null && isRecent(lastPlayed, now);
  const open = item.status === "queued" || finishedByConsole(item) || (item.status === "dropped" && (recent || totalMins(item) < TRIED_MINS));
  const runs = item.runs.length ? item.runs : [makeRun({ startedAt: firstPlayed })];
  const elsewhere = item.platform !== null && item.platform !== "Switch 1";
  const renamed = /^(?:Switch game|Jogo de Switch) [0-9A-F]{16}$/i.test(item.title) && title.name !== item.title;
  const updated = {
    ...item,
    ...(renamed ? { title: title.name } : {}),
    ...(elsewhere
      ? { alsoOn: [...item.alsoOn.filter((o) => o.platform !== "Switch 1"), { platform: "Switch 1" as const, mins: Math.max(title.mins, minsOn(item, "Switch 1")) }] }
      : { platform: "Switch 1" as const, source: item.source === "manual" ? ("nx" as const) : item.source, externalId: item.externalId ?? title.id }),
    runs: runs.map((r, i) => (i === runs.length - 1 ? { ...r, finishedAt: open ? null : r.finishedAt, timeMins: r.timeMins + addedMins, lastAt: open || !r.finishedAt ? (lastPlayed ?? past(r.lastAt, now)) : null } : r)),
  };
  return open ? settle({ ...updated, status: "active" }, lastPlayed, now) : updated;
}
