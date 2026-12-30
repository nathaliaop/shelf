import { readerStamps, takeReports } from "@/domain/reader";
import type { Library } from "@/domain/types";
import { readDiary, readReports } from "./diary";

/** The diary, and what the e-reader said since a device last opened it. */
export async function wholeDiary(userId: string, date: string): Promise<Library | null> {
  const library = await readDiary(userId);
  if (!library) return null;
  const { reports } = await readReports(userId, Object.fromEntries(readerStamps(library)));
  const news = new Map(takeReports(library, reports, date).map((i) => [i.id, i]));
  const known = library.items.map((i) => news.get(i.id) ?? i);
  return { ...library, items: [...known, ...[...news.values()].filter((i) => !library.items.some((old) => old.id === i.id))] };
}
