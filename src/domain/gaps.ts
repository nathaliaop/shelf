import type { MediaItem } from "./types";

/** What a title can be missing, in the order it is told. */
export const GAPS = ["cover", "date", "country"] as const;
export type Gap = (typeof GAPS)[number];

const LACKS: Record<Gap, (item: MediaItem) => boolean> = {
  cover: (i) => !i.coverUrl,
  /** Finished, but nobody wrote down when. */
  date: (i) => i.status === "finished" && !i.runs.some((r) => r.finishedAt),
  country: (i) => !i.country,
};

/** The titles missing something, under what they miss. */
export const gapsOf = (items: MediaItem[]): { gap: Gap; items: MediaItem[] }[] =>
  GAPS.map((gap) => ({ gap, items: items.filter((i) => i.kind !== "course" && LACKS[gap](i)).sort((a, b) => a.title.localeCompare(b.title)) })).filter((g) => g.items.length > 0);
