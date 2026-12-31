import { today, yearOf } from "@/domain/dates";
import { isBook, isCourse, isMovie, KINDS, mediumOf } from "@/domain/kinds";
import { currentRun, copiesOf, lastFinished, placeUnit, playTimes } from "@/domain/progress";
import type { Copy, IsoDate, MediaItem, Run } from "@/domain/types";
import { t } from "@/i18n";
import { clock, hours, longDate, platformName, shortDate } from "@/i18n/format";

export const joined = (...parts: (string | number | null | false | undefined)[]): string => parts.filter(Boolean).join(" · ");
/** "Physical + Audiobook" */
export const copyName = ({ format, edition }: Copy): string => (edition ? `${t().formats[format]} (${edition})` : t().formats[format]);
export const formatNames = (item: MediaItem): string => copiesOf(item).map(copyName).join(" + ");
/** "with Lucas, Bia", or just "solo". */
export const company = (run: Run): string => {
  const others = run.watchedWith.filter((p) => p.toLowerCase() !== "solo");
  return others.length ? t().describe.with(others.join(", ")) : run.watchedWith.length ? t().describe.solo : "";
};
export const volumes = (item: MediaItem): string =>
  item.currentVolume ? t().describe.volumeOf(item.currentVolume, item.totalVolumes) : item.totalVolumes ? t().describe.volumes(item.totalVolumes) : "";

export function runDates(run: Run): string {
  if (run.startedAt && run.finishedAt && run.startedAt !== run.finishedAt) return t().describe.range(longDate(run.startedAt), longDate(run.finishedAt));
  if (run.finishedAt) return longDate(run.finishedAt);
  return run.startedAt ? t().describe.since(longDate(run.startedAt)) : t().describe.noDates;
}

const sizeOf = (item: MediaItem): string => {
  if (isMovie(item)) return item.minsPerUnit ? `${item.minsPerUnit} min` : "";
  if (placeUnit(item) === "minutes") return item.audioMins ? clock(item.audioMins) : "";
  const unit = KINDS[item.kind].unit;
  if (item.kind === "manga") return volumes(item);
  return unit && item.totalUnits ? t().units[unit.name].count(item.totalUnits) : "";
};

/** Who made it, in a list. For a movie, a show or a game that is inside the title. */
export const authorOf = (item: MediaItem): string => (mediumOf(item) === "read" || isCourse(item) ? item.creator : "");

/** "Susanna Clarke · Ebook · since Oct 4" */
/** The year only when it is another one. */
const dayOf = (date: IsoDate): string => (yearOf(date) === yearOf(today()) ? shortDate(date) : longDate(date));

export function describe(item: MediaItem): string {
  const run = currentRun(item);
  const date = lastFinished(item);
  const state =
    item.status === "finished" && date ? t().describe.finishedOn(dayOf(date)) : item.status === "active" && run?.startedAt ? t().describe.since(dayOf(run.startedAt)) : item.status === "dropped" ? t().describe.putDown : "";
  return joined(authorOf(item), item.platform && platformName(item.platform), formatNames(item), item.provider, (item.status !== "active" || !isBook(item)) && sizeOf(item), state);
}
/** "Theater · Cinemark" or "Home" */
export const place = (run: Run): string => (run.location === "theater" ? joined(t().common.theater, run.venue) : run.location === "home" ? t().common.home : "");

/** "Steam Deck 45h · Steam 13h · Switch 2 12h", for a game played on more than one. */
export function hoursByPlatform(item: MediaItem): string {
  const on = playTimes(item).filter((p) => p.mins > 0);
  return on.length > 1 ? joined(...on.map((p) => `${platformName(p.platform)} ${hours(p.mins)}`)) : "";
}
