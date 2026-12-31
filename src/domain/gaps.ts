import type { ItemEdit } from "./mutations";
import { GAPS } from "./schema";
import type { MediaItem } from "./types";

export type Gap = (typeof GAPS)[number];

const LACKS: Record<Gap, (item: MediaItem) => boolean> = {
  cover: (i) => !i.coverUrl,
  /** Finished, but nobody wrote down when. */
  date: (i) => i.status === "finished" && !i.runs.some((r) => r.finishedAt),
  country: (i) => !i.country,
};

/** Nobody knows, you too: it leaves the list. It can still be filled in on its page. */
export const giveUpOn =
  (gap: Gap): ItemEdit =>
  (item) => ({ ...item, unknown: [...new Set([...item.unknown, gap])] });

/** The titles missing something, under what they miss. */
export const gapsOf = (items: MediaItem[]): { gap: Gap; items: MediaItem[] }[] =>
  GAPS.map((gap) => ({ gap, items: items.filter((i) => i.kind !== "course" && LACKS[gap](i) && !i.unknown.includes(gap)).sort((a, b) => a.title.localeCompare(b.title)) })).filter((g) => g.items.length > 0);
