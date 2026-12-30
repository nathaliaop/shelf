import { today } from "@/domain/dates";
import { isMovie, isSeries } from "@/domain/kinds";
import type { MediaItem } from "@/domain/types";
import { editItem, useShelf } from "@/store/shelfStore";
import { STANDALONE } from "./capabilities";
import { applyDetails, fetchDetails } from "./search";

/** A finished show can come back with a new season. On AniList each season is a title of its own. */
const canGrow = (i: MediaItem): boolean => isSeries(i) && (i.status === "active" || (i.status === "finished" && i.source === "tmdb"));
/** Movies on the watchlist can get a date, or have it moved. */
const canMove = (i: MediaItem): boolean => isMovie(i) && i.status === "queued";
export const hasNews = (i: MediaItem): boolean => Boolean(i.externalId) && (canGrow(i) || canMove(i));

/** Asks what is new about one title. One with nothing new is left as it was. */
export async function askNews(item: MediaItem): Promise<void> {
  const details = await fetchDetails(item, useShelf.getState().library.settings.homeCountry);
  if (!details) return;
  editItem(item.id, (i) => {
    const fresh = applyDetails(details)(i);
    return JSON.stringify(fresh) === JSON.stringify(i) ? i : fresh;
  });
}

const KEY = "shelf:news";
const AT_ONCE = 4;
let asked: { day: string; ids: string[] } | null = null;
let looking = false;

/** What was asked today, kept through a reload. Without storage it is asked again, which harms nothing. */
function askedOn(day: string): Set<string> {
  if (asked?.day !== day) {
    asked = { day, ids: [] };
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
      if (saved && typeof saved === "object" && "day" in saved && saved.day === day && "ids" in saved && Array.isArray(saved.ids)) asked.ids = saved.ids.map(String);
    } catch {
      // Nothing readable: start the day anew.
    }
  }
  return new Set(asked.ids);
}
function remember(day: string, ids: string[]): void {
  asked = { day, ids: [...askedOn(day), ...ids] };
  try {
    localStorage.setItem(KEY, JSON.stringify(asked));
  } catch {
    // Full or refused: remembered until the page closes.
  }
}

/** New episodes, seasons that came back and movie dates, once a day for each title, quietly. */
export async function findNews(items: MediaItem[]): Promise<void> {
  if (STANDALONE || looking) return;
  const day = today();
  const done = askedOn(day);
  const due = items.filter((i) => hasNews(i) && !done.has(i.id));
  looking = true;
  try {
    for (let at = 0; at < due.length; at += AT_ONCE) {
      const some = due.slice(at, at + AT_ONCE);
      const answers = await Promise.allSettled(some.map(askNews));
      remember(day, some.filter((_, i) => answers[i]?.status === "fulfilled").map((i) => i.id));
      // Offline or out of turns: the next change or visit tries again.
      if (answers.some((a) => a.status === "rejected")) return;
    }
  } finally {
    looking = false;
  }
}
