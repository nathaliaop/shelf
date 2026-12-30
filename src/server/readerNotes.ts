import { today } from "@/domain/dates";
import { byChapter, hasNotes } from "@/domain/highlights";
import type { Library, MediaItem } from "@/domain/types";
import { query } from "./db";
import { ownerOf } from "./reader";
import { wholeDiary } from "./wholeDiary";

/** Vercel answers with 4.5 MB at most. */
const MOST_BYTES = 3_000_000;

/** One book's note in Obsidian, as exlibris writes it. */
export interface NoteBook {
  id: string;
  /** The book on the e-reader, when it is there too. */
  reader_id: string | null;
  title: string;
  author: string;
  /** Its old note was brought in, so everything that note quotes is here, was corrected, or was removed on purpose. */
  from_notes: boolean;
  highlights: { text: string; note: string; chapter: string; page: string | null; datetime: string | null; kind: "quote" | "lookup"; done: boolean }[];
}
export type NotesAnswer = { stamp: string; same: true } | { stamp: string; books: NoteBook[]; next: string | null };

const toNote = (i: MediaItem): NoteBook => ({
  id: i.id,
  reader_id: i.reader?.id ?? null,
  title: i.title,
  author: i.creator,
  from_notes: hasNotes(i),
  highlights: byChapter(i.highlights)
    .flatMap((c) => c.quotes)
    .map((h) => ({ text: h.text, note: h.note, chapter: h.chapter, page: h.page, datetime: h.at, kind: h.kind, done: h.done })),
});

/** As many books as fit in one answer, from the one after `after`. */
function pageOf(library: Library | null, after: string): { books: NoteBook[]; next: string | null } {
  const all = (library?.items ?? []).filter((i) => i.id > after && i.highlights.length).sort((a, b) => (a.id < b.id ? -1 : 1));
  const books: NoteBook[] = [];
  let bytes = 0;
  for (const item of all) {
    const book = toNote(item);
    bytes += Buffer.byteLength(JSON.stringify(book));
    if (books.length && bytes > MOST_BYTES) return { books, next: books.at(-1)!.id };
    books.push(book);
  }
  return { books, next: null };
}

/** Every quote of every book, for exlibris to keep a copy in Obsidian. It says which answer it has, and hears nothing more while that one still holds. */
export async function notesFor(request: Request): Promise<NotesAnswer> {
  const userId = await ownerOf(request);
  const asked = new URL(request.url).searchParams;
  // Before the diary is read, so a change made meanwhile is told next time.
  const [now] = await query<{ stamp: string }>(
    `select coalesce((select version from diary_versions where user_id = $1), 0) || '-' || coalesce((select extract(epoch from max(received_at)) from reader_books where user_id = $1), 0) as stamp`,
    [userId],
  );
  const stamp = now!.stamp;
  if (asked.get("seen") === stamp) return { stamp, same: true };
  return { stamp, ...pageOf(await wholeDiary(userId, today()), asked.get("after") ?? "") };
}
