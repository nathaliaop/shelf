import { addDays, daysBetween, monthOf, yearOf } from "./dates";
import { mediumOf } from "./kinds";
import { estimateMins } from "./progress";
import type { IsoDate, MediaItem, Run } from "./types";

/** Minutes per month of one year. */
export type MonthMins = number[];
export const emptyMonths = (): MonthMins => Array<number>(12).fill(0);

/** Minutes of a run. A book read to the end with no time written down, as other apps bring them, counts by its pages. */
export const minsOfRun = (item: MediaItem, run: Run): number => run.timeMins || (run.finishedAt && mediumOf(item) === "read" ? estimateMins(item, run.progress || (item.totalUnits ?? 0)) : 0);

/**
 * When a run's minutes were spent. Watched episodes land on their own day; whatever is left is
 * spread evenly from the start of the run to its end (or the last time you were at it, or today), since nothing finer is stored.
 */
export function runMonths(item: MediaItem, run: Run, year: number, now: IsoDate): MonthMins {
  const months = emptyMonths();
  let rest = minsOfRun(item, run);
  if (run.watched.length) {
    const mins = new Map(item.episodes.map((e) => [e.id, e.mins]));
    for (const { episodeId, at } of run.watched) {
      const spent = Math.min(rest, mins.get(episodeId) ?? 0);
      if (!at) continue;
      rest -= spent;
      if (yearOf(at) === year) months[monthOf(at)] = (months[monthOf(at)] ?? 0) + spent;
    }
  }
  const start = run.startedAt ?? run.finishedAt;
  if (rest <= 0 || !start) return months;
  const end = run.finishedAt ?? run.lastAt ?? now;
  const last = end < start ? start : end;
  const perDay = rest / (daysBetween(start, last) + 1);
  for (let month = 0; month < 12; month++) {
    const first = `${year}-${String(month + 1).padStart(2, "0")}-01`;
    const next = month === 11 ? `${year + 1}-01-01` : `${year}-${String(month + 2).padStart(2, "0")}-01`;
    const from = first > start ? first : start;
    const to = addDays(next, -1) < last ? addDays(next, -1) : last;
    if (from <= to) months[month] = (months[month] ?? 0) + perDay * (daysBetween(from, to) + 1);
  }
  return months;
}

export function itemMonths(item: MediaItem, year: number, now: IsoDate): MonthMins {
  return item.runs.reduce((sum, run) => runMonths(item, run, year, now).map((m, i) => m + (sum[i] ?? 0)), emptyMonths());
}

export const sumMins = (months: MonthMins): number => months.reduce((a, b) => a + b, 0);

export interface DurationSpan {
  totalDays: number;
  years: number;
  months: number;
  days: number;
}

/** Breaks minutes into calendar-like years, months (30d) and days for lifetime totals. */
export function durationSpan(mins: number): DurationSpan {
  if (mins < 1440) return { totalDays: 0, years: 0, months: 0, days: 0 };
  const totalDays = Math.round(mins / 1440);
  let years = Math.floor(totalDays / 365);
  const rest = totalDays % 365;
  let months = Math.floor(rest / 30);
  let days = rest % 30;
  if (months >= 12) {
    years += 1;
    months = 0;
    days = 0;
  }
  return { totalDays, years, months, days };
}

