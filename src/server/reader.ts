import { createHash } from "node:crypto";
import { z } from "zod";
import type { ReaderReport } from "@/domain/reader";
import type { Highlight, Status } from "@/domain/types";
import { fingerprint } from "@/services/readerKey";
import { query } from "./db";
import { HttpError } from "./http";

/** The start of "2026-12-06 18:00:00" or an ISO stamp. Anything else counts as not known. */
const day = z.unknown().optional().transform((v) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) && !Number.isNaN(Date.parse(v.slice(0, 10))) ? v.slice(0, 10) : null));
const words = z.string().nullish().transform((v) => v?.trim() ?? "");
const amount = z.number().nonnegative().nullish().catch(null);

/** What exlibris sends: KOReader's own names, and anything missing left out. */
export const wireBookSchema = z.object({
  book_id: z.string().min(1).max(200),
  title: z.string().trim().min(1).max(1000),
  author: words,
  year: z.number().int().nullish().catch(null),
  category: words,
  pages: amount,
  status: words,
  percent_finished: z.number().min(0).max(1).nullish().catch(null),
  started_at: day,
  finished_at: day,
  last_read_at: day,
  reading_time_seconds: amount,
  updated_at: words,
  // KOReader's JSON writer may spell an empty list as {}.
  highlights: z.preprocess(
    (v) => (Array.isArray(v) ? v : []),
    z.array(z.object({ text: z.string().trim().max(50_000), note: words, chapter: words, page: z.union([z.string(), z.number()]).nullish(), datetime: words, drawer: words, done: z.boolean().nullish().catch(null) })).max(20_000),
  ),
});
type WireBook = z.infer<typeof wireBookSchema>;

/** KOReader's underlines are words for nook, and inverted ones are things to look up. */
const VOCABULARY = "underscore";
const LOOK_UP = "invert";
const STATES: Record<string, Status> = { complete: "finished", abandoned: "dropped", tbr: "queued" };
const KINDS: Record<string, ReaderReport["kind"]> = { technical: "book_technical", "non-fiction": "book_nonfiction", informational: "book_nonfiction" };

/** The moment a passage was marked is its name: it stays when the note or the ends of the passage change. */
function nameHighlights(list: WireBook["highlights"]): Highlight[] {
  const used = new Map<string, number>();
  return list
    .filter((h) => h.text && h.drawer !== VOCABULARY)
    .map((h) => {
      const base = h.datetime.replace(/\D/g, "") || createHash("sha256").update(h.text).digest("hex").slice(0, 16);
      const n = (used.get(base) ?? 0) + 1;
      used.set(base, n);
      return {
        id: n > 1 ? `${base}-${n}` : base,
        text: h.text,
        note: h.note,
        chapter: h.chapter,
        page: h.page === null || h.page === undefined ? null : String(h.page),
        at: day.parse(h.datetime),
        kind: h.drawer === LOOK_UP ? "lookup" : "quote",
        starred: false,
        synced: true,
        edited: false,
        // Ticked in Obsidian, back when that was the place for it.
        done: h.done === true,
      };
    });
}

export function toReport(book: WireBook): ReaderReport {
  const percent = typeof book.percent_finished === "number" ? Math.round(book.percent_finished * 100) : null;
  const facts = {
    title: book.title,
    creator: book.author.split("\n").map((a) => a.trim()).filter(Boolean).join(" & "),
    year: book.year ?? null,
    kind: KINDS[book.category] ?? "book_fiction",
    pages: Math.round(book.pages ?? 0) || null,
    // Many books are read to the end and never marked as finished.
    state: STATES[book.status] ?? (percent === 100 ? "finished" : "active"),
    percent,
    startedAt: book.started_at,
    finishedAt: book.finished_at,
    lastReadAt: book.last_read_at,
    timeMins: Math.round((book.reading_time_seconds ?? 0) / 60),
    highlights: nameHighlights(book.highlights),
  };
  const at = Number.isNaN(Date.parse(book.updated_at)) ? new Date() : new Date(book.updated_at);
  return { bookId: book.book_id, stamp: createHash("sha256").update(JSON.stringify(facts)).digest("hex").slice(0, 32), at: at.toISOString(), ...facts };
}

/** Whose exlibris is calling. */
export async function ownerOf(request: Request): Promise<string> {
  const key = /^Bearer (shelf_[0-9a-f]{64})$/.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!key) throw new HttpError(401, "sign_in");
  const [owner] = await query<{ user_id: string }>("select user_id from user_settings where reader_key_hash = $1", [await fingerprint(key)]);
  if (!owner) throw new HttpError(401, "sign_in");
  return owner.user_id;
}

/** Leaves one book where its owner's devices will find it. */
export async function receiveBook(request: Request): Promise<{ ok: true }> {
  const userId = await ownerOf(request);
  const book = wireBookSchema.safeParse(await request.json().catch(() => null));
  if (!book.success) throw new HttpError(400, "bad_request");
  const report = toReport(book.data);
  await query(
    `insert into reader_books (user_id, id, stamp, report) values ($1, $2, $3, $4)
     on conflict (user_id, id) do update set stamp = excluded.stamp, report = excluded.report, received_at = now()
     where reader_books.stamp is distinct from excluded.stamp`,
    [userId, report.bookId, report.stamp, JSON.stringify(report)],
  );
  return { ok: true };
}
