import { countryCode } from "@/domain/schema";
import { normalizeTitle } from "@/domain/text";
import { today } from "@/domain/dates";
import { isBook } from "@/domain/kinds";
import { datedFinish } from "@/domain/mutations";
import { lastFinished } from "@/domain/progress";
import type { IsoDate, MediaItem } from "@/domain/types";
import { parseCsv } from "./csv";
import { bookTitle, toDay } from "./history";
import type { TextFile } from "./zip";

/** What a list says about a title you already have. */
export interface Fill {
  title: string;
  country: string | null;
  coverUrl: string | null;
  replaceCover?: boolean;
  finishedAt: IsoDate | null;
}

const ONLY = ["title", "country", "cover", "replace_cover", "finished"];
const nameOf = (title: string): string => normalizeTitle(bookTitle(title));

/** A list of titles with only a country, a cover or the day they ended beside them. Null for any other file. */
export function parseFill({ text }: TextFile): Fill[] | null {
  const rows = parseCsv(text);
  const columns = Object.keys(rows[0] ?? {});
  if (columns.length < 2 || !columns.includes("title") || !columns.every((c) => ONLY.includes(c))) return null;
  return rows.map((row) => {
    const rawCover = row.replace_cover || row.cover || "";
    return {
      title: row.title ?? "",
      country: countryCode.safeParse((row.country ?? "").toUpperCase()).data ?? null,
      coverUrl: /^https:\/\/\S+$/.test(rawCover) ? rawCover : null,
      replaceCover: Boolean(row.replace_cover),
      finishedAt: toDay(row.finished ?? ""),
    };
  });
}

/** Fills in only what is missing (or replaces a cover when explicitly asked via replace_cover), and never adds a title. */
export function fillIn(items: MediaItem[], fills: Fill[]): MediaItem[] {
  const byName = new Map(fills.map((fill) => [nameOf(fill.title), fill]));
  return items.flatMap((item) => {
    const fill = byName.get(nameOf(item.title));
    if (!fill) return [];
    const country = item.country ?? fill.country;
    const coverUrl = fill.replaceCover && fill.coverUrl ? fill.coverUrl : (item.coverUrl ?? fill.coverUrl);
    const date = item.status === "finished" && !lastFinished(item) ? fill.finishedAt : null;
    if (country === item.country && coverUrl === item.coverUrl && !date) return [];
    const filled = { ...item, country, coverUrl };
    return [date ? datedFinish(date, today())(filled) : filled];
  });
}

/** Books brought in before the series and the odd signs were left out of the name lose them, unless that makes two of the same. */
export function tidyNames(items: MediaItem[]): MediaItem[] {
  const names = new Set(items.filter(isBook).map((i) => normalizeTitle(i.title)));
  return items.flatMap((item) => {
    const title = isBook(item) ? bookTitle(item.title) : item.title;
    const norm = normalizeTitle(title);
    if (!title || title === item.title || names.has(norm)) return [];
    names.add(norm);
    return [{ ...item, title }];
  });
}
