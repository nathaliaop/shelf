import { hash } from "@/domain/factory";
import { noteQuoteId, withoutRepeats } from "@/domain/highlights";
import type { Highlight, IsoDate, MediaKind, Status } from "@/domain/types";
import { emptyPast, toDay, type Past } from "./history";
import type { TextFile } from "./zip";

const HEAD = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;
/** What exlibris writes comes to shelf by itself, or came from it. */
const WRITTEN_BY_EXLIBRIS = /<!-- exlibris:(\w+):start -->[\s\S]*?<!-- exlibris:\1:end -->/g;
/** The Kindle stops copying after a share of the book, and leaves this in the place of the text. */
const CUT_SHORT = /\s*<You have reached the clipping limit for this item>\s*/gi;
/** exlibris makes up these names for books without chapters. */
const NO_CHAPTER = /^(highlights|unsorted|notes)$/i;
const PLACE = /^\*(?:(\d\d\/\d\d\/\d{4}))?(?: · )?(?:p\. (.+?)|(\d+:\d\d))?\*$/;
const NOTE = /^\*\*Note:\*\*\s*/;

const STATES: Record<string, Status> = { complete: "finished", reading: "active", abandoned: "dropped", tbr: "queued" };
const KINDS: Record<string, MediaKind> = { technical: "book_technical", "non-fiction": "book_nonfiction", informational: "book_nonfiction", fiction: "book_fiction" };

function readHead(text: string): Map<string, string> {
  const fields = new Map<string, string>();
  for (const line of text.split(/\r?\n/)) {
    const [, key, value] = /^(\w+):\s*(.*?)\s*$/.exec(line) ?? [];
    if (key && value) fields.set(key, /^".*"$/.test(value) ? value.slice(1, -1).replace(/\\(["\\])/g, "$1") : value.replace(/^'(.*)'$/, "$1"));
  }
  return fields;
}

/** The passages of a note, each with the day and page over it and the thought under it. Your own text around them is left alone. */
function readQuotes(body: string): Highlight[] {
  const found: { lines: string[]; note: string[]; page: string | null; at: IsoDate | null; chapter: string }[] = [];
  let chapter = "";
  let place: { page: string | null; at: IsoDate | null } = { page: null, at: null };
  let inside: "quote" | "note" | null = null;
  for (const line of body.split(/\r?\n/)) {
    const heading = /^#{2,3} (.+)$/.exec(line)?.[1]?.trim();
    const here = PLACE.exec(line.trim());
    const last = found.at(-1);
    if (line.startsWith(">")) {
      const words = line.replace(/^> ?/, "");
      if (inside === "quote") last!.lines.push(words);
      else found.push({ lines: [words], note: [], ...place, chapter });
      inside = "quote";
    } else if (heading) {
      chapter = NO_CHAPTER.test(heading) ? "" : heading;
      inside = null;
    } else if (line.trim() === "---") {
      inside = null;
      place = { page: null, at: null };
    } else if (here && line.trim() !== "**") {
      inside = null;
      place = { at: here[1] ? toDay(here[1]) : null, page: here[2] ?? here[3] ?? null };
    } else if (NOTE.test(line) && last) {
      inside = "note";
      last.note.push(line.replace(NOTE, ""));
    } else if (inside === "note") {
      // The Kindle keeps every version of a note that was saved twice.
      if (!last!.note.includes(line)) last!.note.push(line);
    } else inside = null;
  }
  const used = new Map<string, number>();
  return found.flatMap((q) => {
    const text = q.lines.join("\n").replace(CUT_SHORT, "… ").trim();
    // A callout is a box of your own, and not something the book says.
    if (text === "…" || !text || /^\[!/.test(text)) return [];
    const name = noteQuoteId(hash(text).toString(36));
    const n = (used.get(name) ?? 0) + 1;
    used.set(name, n);
    return { id: n > 1 ? `${name}-${n}` : name, text, note: q.note.join("\n").trim(), chapter: q.chapter, page: q.page, at: q.at, kind: "quote" as const, starred: false, synced: false, edited: false, done: false };
  });
}

/** The books in a folder of Obsidian notes made by exlibris, from the Kindle's old clippings or written by hand. */
export function parseNotes(files: TextFile[]): Past[] {
  return files.flatMap(({ name, text }) => {
    const [whole = "", head = ""] = HEAD.exec(text) ?? [];
    const fields = readHead(head);
    if (!/^\s+- books$/m.test(head)) return [];
    const highlights = withoutRepeats(readQuotes(text.slice(whole.length).replace(WRITTEN_BY_EXLIBRIS, "")));
    if (!highlights.length) return [];
    const get = (key: string): string => fields.get(key) ?? "";
    return {
      ...emptyPast("book", get("title") || (name.split("/").at(-1) ?? name).replace(/\.md$/i, "")),
      creator: get("author"),
      year: Number(get("year")) || null,
      pages: Number(get("pages")) || null,
      state: STATES[get("status")] ?? "finished",
      // For the old clippings these are the days of the first and the last quote, which is close enough.
      startedAt: toDay(get("started_at")),
      finishedAt: toDay(get("finished_at")),
      highlights,
      bookKind: KINDS[get("category")] ?? null,
      coverUrl: /^https:\/\/\S+$/.test(get("cover")) ? get("cover") : null,
    };
  });
}
