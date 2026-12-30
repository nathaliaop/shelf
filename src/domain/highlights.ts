import { newId } from "./factory";
import type { ItemEdit } from "./mutations";
import { plain } from "./text";
import type { Highlight, MediaItem } from "./types";

export const favoriteQuote = (item: MediaItem): Highlight | null => item.highlights.find((h) => h.starred) ?? null;
export const searchWords = (query: string): string[] => plain(query).split(/\s+/).filter(Boolean);

/** What each quote says, made plain once. Quotes are never changed in place, so this never goes stale. */
const flat = new WeakMap<Highlight, string>();
function textOf(highlight: Highlight): string {
  let text = flat.get(highlight);
  if (text === undefined) flat.set(highlight, (text = plain(`${highlight.text}\n${highlight.note}\n${highlight.chapter}`)));
  return text;
}

/** Quotes that have every word, in the quote, its note or its chapter. */
export function searchQuotes(highlights: Highlight[], query: string): Highlight[] {
  const words = searchWords(query);
  return words.length ? highlights.filter((h) => words.every((w) => textOf(h).includes(w))) : highlights;
}

export interface Chapter {
  name: string;
  quotes: Highlight[];
}

/** Where a quote is in an audiobook, kept as "1:05" in the place of the page. */
export const timeMark = (mins: number): string => `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, "0")}`;
export function minutesOf(mark: string | null): number | null {
  const [, h, m] = /^(\d+):(\d\d)$/.exec(mark ?? "") ?? [];
  return h && m ? Number(h) * 60 + Number(m) : null;
}

const pageOf = (h: Highlight): number => (h.page && /^\d+$/.test(h.page) ? Number(h.page) : (minutesOf(h.page) ?? Infinity));

/** Quotes under their chapters, in the order of the book. The ones you typed go by their page. */
export function byChapter(highlights: Highlight[]): Chapter[] {
  const chapters = new Map<string, Highlight[]>();
  const typed = highlights.filter((h) => !h.synced).sort((a, b) => pageOf(a) - pageOf(b));
  for (const h of [...highlights.filter((x) => x.synced), ...typed]) chapters.set(h.chapter, [...(chapters.get(h.chapter) ?? []), h]);
  return [...chapters].map(([name, quotes]) => ({ name, quotes }));
}

/** One favourite per book: starring another moves the star. */
export const toggleStar =
  (id: string): ItemEdit =>
  (item) => ({ ...item, highlights: item.highlights.map((h) => (h.id === id ? { ...h, starred: !h.starred } : h.starred ? { ...h, starred: false } : h)) });

export type QuoteText = Pick<Highlight, "text" | "note" | "page" | "chapter">;

const sameWords = (text: string): string => plain(text).replace(/[^\p{L}\p{N}]+/gu, " ").trim();
/** The quotes that are not already among the others. */
export function notAmong(quotes: Highlight[], others: Highlight[]): Highlight[] {
  const said = new Set(others.map((h) => sameWords(h.text)));
  return quotes.filter((h) => !said.has(sameWords(h.text)));
}

/** Quotes selected twice on the same day, the second time with more or less of the text: only the longest stays, unless the other has a note. */
export function withoutRepeats(quotes: Highlight[]): Highlight[] {
  const words = quotes.map((h) => ` ${sameWords(h.text)} `);
  return quotes.filter((h, i) => h.note || !quotes.some((o, j) => j !== i && o.at === h.at && words[j]!.includes(words[i]!) && (words[j] !== words[i] || Boolean(o.note) || j < i)));
}

const FROM_NOTES = "note-";
export const noteQuoteId = (name: string): string => `${FROM_NOTES}${name}`;
export const isFromNotes = (h: Pick<Highlight, "id">): boolean => h.id.startsWith(FROM_NOTES);
/** Its old notes were brought in already, whatever was done to them here since. */
export const hasNotes = (item: MediaItem): boolean => item.highlights.some(isFromNotes) || item.removedQuotes.some((id) => isFromNotes({ id }));

/** Brings in what the notes have and shelf does not. What was corrected or removed here does not come back. */
export const takeNoted =
  (quotes: Highlight[]): ItemEdit =>
  (item) => {
    const known = new Set([...item.highlights.map((h) => h.id), ...item.removedQuotes]);
    const news = notAmong(quotes, item.highlights).filter((h) => !known.has(h.id));
    return news.length ? { ...item, highlights: [...item.highlights, ...news] } : item;
  };

/** Writes a quote in by hand, or corrects one, wherever it came from. */
export const writeQuote =
  (words: QuoteText, at: string, id?: string): ItemEdit =>
  (item) => ({
    ...item,
    highlights: id
      ? item.highlights.map((h) => (h.id === id ? { ...h, ...words, edited: true } : h))
      : [...item.highlights, { id: newId(), ...words, at, kind: "quote", starred: false, synced: false, edited: false, done: false }],
  });

/** The e-reader and the old notes still have theirs, so those are remembered. */
export const removeQuote =
  (id: string): ItemEdit =>
  (item) => {
    const gone = item.highlights.find((h) => h.id === id);
    if (!gone) return item;
    return { ...item, highlights: item.highlights.filter((h) => h !== gone), removedQuotes: gone.synced || isFromNotes(gone) ? [...item.removedQuotes, id] : item.removedQuotes };
  };

export const toggleDone =
  (id: string): ItemEdit =>
  (item) => ({ ...item, highlights: item.highlights.map((h) => (h.id === id ? { ...h, done: !h.done } : h)) });

export interface ToLookUp {
  item: MediaItem;
  waiting: Highlight[];
  done: Highlight[];
}
const latest = (list: Highlight[]): string => list.reduce((day, h) => ((h.at ?? "") > day ? h.at! : day), "");
/** Everything marked to look up, book by book. The book marked last goes first. */
export function toLookUp(items: MediaItem[]): ToLookUp[] {
  return items
    .map((item) => {
      const marked = item.highlights.filter((h) => h.kind === "lookup");
      return { item, waiting: marked.filter((h) => !h.done), done: marked.filter((h) => h.done) };
    })
    .filter((b) => b.waiting.length || b.done.length)
    .sort((a, b) => latest([...b.waiting, ...b.done]).localeCompare(latest([...a.waiting, ...a.done])));
}
export const lookUpAddress = (h: Highlight): string => `https://www.google.com/search?q=${encodeURIComponent(h.text.slice(0, 200))}`;
