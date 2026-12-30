import { quarterOf, yearOf } from "./dates";
import { newId } from "./factory";
import { QUARTERS } from "./schema";
import type { IsoDate, Library, MediaItem, PlanItem, Quarter } from "./types";

export interface PlanEntry {
  plan: PlanItem;
  item: MediaItem;
  /** The title was finished that year. */
  done: boolean;
  /** Not finished, and planned again for this later year. */
  movedTo: number | null;
}

function reached(plan: PlanItem, item: MediaItem): boolean {
  return [item.completedAt, ...item.runs.map((r) => r.finishedAt)].some((date) => date && yearOf(date) === plan.year);
}

/** The next year a title that was not finished in time is planned for. */
export function movedTo(plan: PlanItem, item: MediaItem, all: PlanItem[]): number | null {
  if (reached(plan, item)) return null;
  const later = all.filter((p) => p.itemId === plan.itemId && p.year > plan.year).map((p) => p.year);
  return later.length ? Math.min(...later) : null;
}

export function planEntries(library: Library, year: number): PlanEntry[] {
  const items = new Map(library.items.map((i) => [i.id, i]));
  return library.plan.flatMap((plan) => {
    const item = items.get(plan.itemId);
    if (plan.year !== year || !item) return [];
    return [{ plan, item, done: reached(plan, item), movedTo: movedTo(plan, item, library.plan) }];
  });
}

/** Current quarter first, then the ones already behind us, then what is ahead. */
export function quarterOrder(year: number, now: IsoDate): Quarter[] {
  const all: Quarter[] = ["Q1", "Q2", "Q3", "Q4"];
  if (yearOf(now) !== year) return all;
  const current = all.indexOf(quarterOf(now));
  return [...all.slice(0, current + 1).reverse(), ...all.slice(current + 1)];
}

/** When something can still be planned for: this quarter and the four after it. */
export function comingQuarters(now: IsoDate): { year: number; quarter: Quarter }[] {
  const first = yearOf(now) * 4 + QUARTERS.indexOf(quarterOf(now));
  return [0, 1, 2, 3, 4].map((n) => ({ year: Math.floor((first + n) / 4), quarter: QUARTERS[(first + n) % 4]! }));
}

export const makePlanItem = (itemId: string, year: number, quarter: Quarter, rolledFrom: number | null = null): PlanItem => ({
  id: newId(),
  itemId,
  year,
  quarter,
  rolledFrom,
  updatedAt: new Date().toISOString(),
});

export type RollChoice = "Q1" | "drop";

/** Plans what is left of a year for the next one, and leaves it in the old one as it was. Titles already planned there are not doubled. */
export function rollOver(library: Library, year: number, choices: Record<string, RollChoice>): Library {
  const planned = new Set(library.plan.filter((p) => p.year === year + 1).map((p) => p.itemId));
  const now = new Date().toISOString();
  const tombstones = { ...library.tombstones };
  const kept: PlanItem[] = [];
  const added: PlanItem[] = [];
  for (const plan of library.plan) {
    const choice = choices[plan.id];
    if (choice === "drop") {
      tombstones[plan.id] = now;
      continue;
    }
    kept.push(plan);
    if (choice && !planned.has(plan.itemId)) {
      added.push(makePlanItem(plan.itemId, year + 1, choice, plan.rolledFrom ?? year));
    }
  }
  return { ...library, plan: [...kept, ...added], tombstones };
}
