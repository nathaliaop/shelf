import { daysBetween, monthOf } from "@/domain/dates";
import type { Unit } from "@/domain/kinds";
import { hasAired, nextEpisode, UNDATED, type Progress } from "@/domain/progress";
import { durationSpan } from "@/domain/time";
import type { Episode, IsoDate, MediaItem, Platform } from "@/domain/types";
import { t } from ".";

const day = (iso: IsoDate): number => Number(iso.slice(8, 10));
const monthShort = (iso: IsoDate): string => t().monthsShort[monthOf(iso)] ?? "";

/** "Jan 9" or "9 jan" */
export const shortDate = (iso: IsoDate): string => t().dayMonth(day(iso), monthShort(iso));
export const longDate = (iso: IsoDate): string => t().dayMonthYear(day(iso), monthShort(iso), iso.slice(0, 4));
export const monthTitle = (yearMonth: string): string => t().monthYear(t().monthsLong[Number(yearMonth.slice(5, 7)) - 1] ?? "", yearMonth.slice(0, 4));

/** "tomorrow", "Thu" within a week, otherwise "Jan 9". */
export function airLabel(iso: IsoDate, now: IsoDate): string {
  const days = daysBetween(now, iso);
  if (days === 1) return t().tomorrow;
  if (days > 1 && days < 7) return t().weekdays[new Date(`${iso}T00:00:00Z`).getUTCDay()] ?? shortDate(iso);
  return shortDate(iso);
}

export function airingText(item: MediaItem, now: IsoDate): string {
  const next = nextEpisode(item);
  if (!next?.airDate || hasAired(next, now)) return "";
  return next.airDate >= UNDATED ? t().describe.noDateYet : t().describe.airs(airLabel(next.airDate, now));
}

/** "out tomorrow", "out in 12 days", then "out Oct 1, 2027". */
export function comesOut(date: IsoDate, now: IsoDate): string {
  const days = daysBetween(now, date);
  return days <= 30 ? t().describe.outIn(days) : t().describe.outOn(longDate(date));
}

const decimal = (n: number): string => String(n).replace(".", t().decimal);
export const percentText = (n: number): string => `${decimal(n)}%`;
export const wholeNumber = (n: number): string => n.toLocaleString(t().numberFormat);

/** "BR" -> "Brazil" or "Brasil". */
export const countryName = (code: string): string => new Intl.DisplayNames(t().numberFormat, { type: "region", fallback: "code" }).of(code) ?? code;

/** Consoles keep their own names in every language. */
export const platformName = (platform: Platform): string => (platform === "Other" ? t().common.otherPlatform : platform);

/** "30m", "1.5h", "46h" */
export function hours(mins: number): string {
  const h = mins / 60;
  if (mins > 0 && h < 1) return `${Math.max(1, Math.round(mins))}m`;
  return `${h < 10 && h % 1 >= 0.05 ? decimal(Number(h.toFixed(1))) : Math.round(h)}h`;
}

/** "9.786 h" or "9,786 h" for large lifetime totals. */
export function bigHours(mins: number): string {
  if (mins < 60) return hours(mins);
  const h = mins / 60;
  const num = h < 10 && h % 1 >= 0.05 ? decimal(Number(h.toFixed(1))) : wholeNumber(Math.round(h));
  return `${num} h`;
}

/** "1 ano, 1 mês e 13 dias" / "6 months and 21 days"; empty when under a full day. */
export function humanSpan(mins: number): string {
  const { totalDays, years, months, days } = durationSpan(mins);
  if (totalDays < 1) return "";
  const L = t().stats.lifetime;
  const parts: string[] = [];
  if (years > 0) parts.push(L.spanYear(years));
  if (months > 0) parts.push(L.spanMonth(months));
  if (days > 0) parts.push(L.spanDay(days));
  if (parts.length <= 1) return parts[0] ?? "";
  if (parts.length === 2) return `${parts[0]}${t().archive.and}${parts[1]}`;
  return `${parts[0]}, ${parts[1]}${t().archive.and}${parts[2]}`;
}

/** "3h 20m", for a place in an audiobook, where rounding would lose it. */
export const clock = (mins: number): string => [mins >= 60 && `${Math.floor(mins / 60)}h`, (mins % 60 > 0 || mins < 60) && `${mins % 60}m`].filter(Boolean).join(" ");

/** "15 p", "1 ch" */
export const progressUnit = (n: number, unit: Unit): string => `${n} ${t().units[unit].short}`;

/** "168/245 p", "35%", "3h 20m of 11h" */
export function progressLabel({ done, total, unit }: Progress): string {
  if (unit === "percent") return percentText(done);
  if (unit === "minutes") return total ? t().ofTotal(clock(done), clock(total)) : clock(done);
  return total ? `${done}/${progressUnit(total, unit)}` : progressUnit(done, unit);
}

/** Episodes nobody named are stored without a title, so they read right in every language. */
export const episodeTitle = (e: Pick<Episode, "number" | "title">): string => (!e.title || /^(Episode|Episódio) \d+$/.test(e.title) ? t().describe.episode(e.number) : e.title);

const COUNTRIES = "AE AR AT AU BE BO BR CA CH CL CN CO CR CU CZ DE DK DO EC EE EG ES FI FR GB GR GT HK HN HU ID IE IL IN IR IS IT JP KE KR MA MX MY NG NI NL NO NZ PA PE PH PL PR PT PY RO RU SE SG SN SV TH TR TW UA US UY VE VN ZA".split(" ");
/** Every country on offer by name, with the one already chosen among them. */
export const countryOptions = (mine: string): { value: string; label: string }[] =>
  [...new Set([...COUNTRIES, mine])].map((value) => ({ value, label: countryName(value) })).sort((a, b) => a.label.localeCompare(b.label));
