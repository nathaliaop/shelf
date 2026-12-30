import { z } from "zod";
import { addDays } from "./dates";
import { makeItem } from "./factory";
import { isFromNotes, notAmong } from "./highlights";
import { BOOK_KINDS } from "./kinds";
import { finishRun, startRun, switchCopy } from "./mutations";
import { currentRun, estimateMins, isIn, openRun } from "./progress";
import { highlightSchema, isoDate, STATUSES } from "./schema";
import { normalizeTitle } from "./text";
import type { Highlight, IsoDate, Library, MediaItem } from "./types";

/** What an e-reader says about one book. Its place, time and dates are its own; its quotes can be changed in shelf. */
export const readerReportSchema = z.object({
  bookId: z.string(),
  /** Changes whenever anything below does. */
  stamp: z.string(),
  /** When the e-reader wrote it. */
  at: z.string(),
  title: z.string().min(1),
  creator: z.string(),
  year: z.number().int().nullable(),
  kind: z.enum(BOOK_KINDS),
  pages: z.number().int().positive().nullable(),
  state: z.enum(STATUSES),
  /** Null from an older plugin, which does not send it. */
  percent: z.number().int().min(0).max(100).nullable(),
  startedAt: isoDate.nullable(),
  finishedAt: isoDate.nullable(),
  lastReadAt: isoDate.nullable(),
  /** Over every time the book was read. */
  timeMins: z.number().int().nonnegative(),
  highlights: z.array(highlightSchema),
});
export type ReaderReport = z.infer<typeof readerReportSchema>;

/** A book not opened for longer than this is not one you are reading. */
const RECENT_DAYS = 60;
/** Starting a finished book over, and not just looking something up in its last pages. */
const REREAD_BELOW = 50;

/** The id of a book that came from the e-reader, the same on every device. */
export const readerItemId = (bookId: string): string => `reader-${bookId}`;

/** Its place, time and dates come from the e-reader, so nothing asks you for them. */
export const followsReader = (item: MediaItem): boolean => item.reader !== null && item.format === "Ebook";

const mainTitle = (title: string): string => normalizeTitle(title.split(/[:(–—]/)[0] ?? "");
const surname = (creator: string): string => normalizeTitle(creator.split(/&|;|,? and |\n/)[0]?.trim().split(/\s+/).at(-1) ?? "");
export const sameBook = (item: MediaItem, report: Pick<ReaderReport, "title" | "creator">): boolean => {
  if (!item.kind.startsWith("book_")) return false;
  if (normalizeTitle(item.title) === normalizeTitle(report.title)) return true;
  // One side has the subtitle in the title: then the author has to agree.
  const main = mainTitle(item.title);
  if (!main || main !== mainTitle(report.title) || (item.title.includes(":") && report.title.includes(":"))) return false;
  const [a, b] = [normalizeTitle(item.creator), normalizeTitle(report.creator)];
  return Boolean(a && b) && (a.includes(surname(report.creator)) || b.includes(surname(item.creator)));
};

/** Nobody undoes this many mistakes at once: the reader lost them. */
const LOST_TOGETHER = 3;

/**
 * The e-reader brings the quotes, and a mistake undone there goes from here too. What was corrected or removed here stays
 * that way. A reader that was reset, or a book deleted and put back, has lost them without anyone meaning to. It knows none
 * of them, and either its place or its reading time went backwards or there were several. Those stay, and are shelf's own
 * from then on: otherwise the next report, which has nothing odd about it, would take them away.
 */
function mergeHighlights({ highlights: mine, removedQuotes }: MediaItem, theirs: Highlight[], wentBack: boolean): Highlight[] {
  const known = new Map(mine.map((h) => [h.id, h]));
  const incoming = new Set(theirs.map((h) => h.id));
  const synced = mine.filter((h) => h.synced);
  const lost = (wentBack || synced.length >= LOST_TOGETHER) && !synced.some((h) => incoming.has(h.id));
  const others = mine.filter((h) => !incoming.has(h.id) && (lost || h.edited || !h.synced)).map((h) => ({ ...h, synced: false }));
  const replaceable = (h: Highlight): boolean => isFromNotes(h) && !h.edited;
  return [
    ...theirs
      .filter((h) => !removedQuotes.includes(h.id))
      .map((h) => {
        const old = known.get(h.id);
        if (!old) return h;
        return old.edited ? { ...old, synced: true } : { ...h, starred: old.starred, done: old.done };
      }),
    ...others.filter((h) => !replaceable(h)),
    // An old book opened again: the e-reader now speaks for what it still has.
    ...notAmong(others.filter(replaceable), theirs),
  ];
}

/** Opened and closed again. Not worth a page in the diary. */
const barelyOpened = (r: ReaderReport): boolean => r.state === "active" && (r.percent ?? 0) < 1 && r.timeMins < 5 && !r.highlights.length;

/** Three times faster than you read, and by more than a few pages: part of it was not in the e-reader. */
const TOO_FAST = 3;
const WORTH_MINS = 20;

/** Read on paper and never written down: the e-reader jumped to where the paper was left. Only for a book you have on paper too, or skipping ahead would count as reading. */
function paperMins(item: MediaItem, report: ReaderReport, progress: number): number {
  const run = openRun(item);
  if (!run || !item.reader || !item.totalUnits || !isIn(item, "Physical")) return 0;
  const inReader = Math.max(0, report.timeMins - item.reader.timeMins);
  const needed = estimateMins(item, Math.max(0, progress - run.progress));
  return needed > inReader * TOO_FAST && needed - inReader >= WORTH_MINS ? needed - inReader : 0;
}

function follow(item: MediaItem, report: ReaderReport, now: IsoDate): MediaItem {
  const before = item.reader;
  const moved = before?.state !== report.state || before.percent !== report.percent;
  if (report.state === "queued" || !moved) return withTime(item, report);

  if (item.status === "finished" && !openRun(item)) {
    const again = before?.state === "finished" && report.state === "active" && report.percent !== null && report.percent < REREAD_BELOW;
    if (!again) return item;
  }
  // You took "finished" back here, and the e-reader still says it.
  if (report.state === "finished" && before?.state === "finished") return withTime(item, report);

  const opened = openRun(item)
    ? item
    : { ...item, runs: [...item.runs, { ...startRun(report.lastReadAt ?? now)(item).runs.at(-1)!, id: `${item.id}-r${item.runs.length + 1}`, ...(item.runs.length ? {} : { startedAt: report.startedAt }) }] };
  const run = currentRun(opened)!;
  // Read on paper meanwhile, the e-reader is behind and does not know. It leads again once it catches up.
  const behind = report.percent !== null && run.percent !== null && (before?.percent ?? 100) < run.percent && report.percent < run.percent;
  const percent = report.percent === null || behind ? run.percent : Math.min(99, report.percent);
  const progress = item.totalUnits && percent !== null ? Math.round((item.totalUnits * percent) / 100) : run.progress;
  const reading = withTime(
    { ...opened, status: "active", runs: opened.runs.map((r) => (r === run ? { ...r, startedAt: r.startedAt ?? report.startedAt, percent, progress, lastAt: report.lastReadAt, timeMins: r.timeMins + paperMins(item, report, progress) } : r)) },
    report,
  );
  if (report.state === "finished") {
    const done = finishRun(report.finishedAt ?? report.lastReadAt ?? now)(reading);
    return { ...done, runs: done.runs.map((r) => (r.id === run.id ? { ...r, percent: 100 } : r)) };
  }
  const forgotten = !before && item.status === "queued" && report.lastReadAt !== null && report.lastReadAt < addDays(now, -RECENT_DAYS);
  return report.state === "dropped" || forgotten ? { ...reading, status: "dropped" } : reading;
}

/** The e-reader counts every reading together. What the earlier ones took is already written down. */
function withTime(item: MediaItem, report: ReaderReport): MediaItem {
  const run = currentRun(item);
  if (!run) return item;
  const earlier = item.runs.slice(0, -1).reduce((sum, r) => sum + r.timeMins, 0);
  // Hours on paper and on the e-reader add up: what counts is how much its own grew.
  const more = item.reader ? Math.max(0, report.timeMins - item.reader.timeMins) : 0;
  const timeMins = Math.max(run.timeMins + more, item.reader ? 0 : report.timeMins - earlier);
  return timeMins === run.timeMins ? item : { ...item, runs: item.runs.map((r) => (r === run ? { ...r, timeMins } : r)) };
}

const wentBack = (before: MediaItem["reader"], report: ReaderReport): boolean =>
  before !== null && (report.timeMins < before.timeMins || (report.percent ?? 0) < (before.percent ?? 0));

const wentOn = (before: MediaItem["reader"], report: ReaderReport): boolean =>
  before !== null && report.timeMins > before.timeMins && (report.percent ?? 0) > (before.percent ?? 0);

function take(found: MediaItem | null, report: ReaderReport, now: IsoDate): MediaItem {
  const fresh = found ?? makeItem({ id: readerItemId(report.bookId), kind: report.kind, title: report.title, creator: report.creator, year: report.year, format: "Ebook" });
  const item: MediaItem = {
    ...fresh,
    creator: fresh.creator || report.creator,
    year: fresh.year ?? report.year,
    totalUnits: fresh.totalUnits ?? report.pages,
    // A book you have on paper or as audio keeps its own progress, and only gets the quotes.
    format: fresh.format === null || !fresh.runs.length ? "Ebook" : fresh.format,
    alsoIn: fresh.runs.length && fresh.format && !isIn(fresh, "Ebook") ? [...fresh.alsoIn, { format: "Ebook" as const, edition: "" }] : fresh.alsoIn,
    highlights: mergeHighlights(fresh, report.highlights, wentBack(fresh.reader, report)),
  };
  // On paper until now, and going on in the e-reader: that is the copy being read.
  const back = item.format === "Physical" && item.status === "active" && isIn(item, "Ebook") && wentOn(fresh.reader, report);
  const held = back ? switchCopy({ format: "Ebook", edition: item.alsoIn.find((c) => c.format === "Ebook")?.edition ?? "" })(item) : item;
  const followed = held.format === "Ebook" ? follow(held, report, now) : held;
  return { ...followed, reader: { id: report.bookId, stamp: report.stamp, at: report.at, state: report.state, percent: report.percent, timeMins: report.timeMins } };
}

/** Reports already taken in, so only the news is fetched. */
export const readerStamps = (library: Library): Map<string, string> => new Map(library.items.flatMap((i) => (i.reader ? [[i.reader.id, i.reader.stamp] as const] : [])));

/** The titles that change with what the e-reader says, ready to be put on the shelf. */
export function takeReports(library: Library, reports: ReaderReport[], now: IsoDate): MediaItem[] {
  const changed = new Map<string, MediaItem>();
  for (const report of [...reports].sort((a, b) => a.at.localeCompare(b.at))) {
    const items = [...library.items.filter((i) => !changed.has(i.id)), ...changed.values()];
    const found = items.find((i) => i.reader?.id === report.bookId) ?? items.find((i) => sameBook(i, report)) ?? null;
    if (found?.reader?.stamp === report.stamp) continue;
    // The same book in another file. The one read last speaks for it.
    if (found?.reader && found.reader.id !== report.bookId && found.reader.at > report.at) continue;
    if (!found) {
      if (barelyOpened(report)) continue;
      // Taken off the shelf: it only comes back if you go on reading it.
      const removed = library.tombstones[readerItemId(report.bookId)];
      if (removed && !(report.lastReadAt && report.lastReadAt > removed.slice(0, 10))) continue;
    }
    const item = take(found, report, now);
    changed.set(item.id, item);
  }
  return [...changed.values()];
}
