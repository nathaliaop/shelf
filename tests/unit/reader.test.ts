import { describe, expect, it } from "vitest";
import { emptyLibrary, makeItem, makeRun } from "@/domain/factory";
import { byChapter, favoriteQuote, minutesOf, removeQuote, searchQuotes, timeMark, toggleDone, toggleStar, toLookUp, writeQuote } from "@/domain/highlights";
import { finishRun, reopen, startRun, switchCopy } from "@/domain/mutations";
import { currentRun } from "@/domain/progress";
import { followsReader, readerItemId, readerStamps, takeReports, type ReaderReport } from "@/domain/reader";
import { markMatches } from "@/domain/text";
import type { Highlight, Library, MediaItem } from "@/domain/types";

const NOW = "2026-12-20";
const quote = (id: string, patch: Partial<Highlight> = {}): Highlight => ({ id, text: `Quote ${id}`, note: "", chapter: "", page: null, at: NOW, kind: "quote", starred: false, synced: true, edited: false, done: false, ...patch });
let clock = 0;
const report = (patch: Partial<ReaderReport> = {}): ReaderReport => ({
  bookId: "k1",
  stamp: `s${++clock}`,
  at: new Date(Date.UTC(2026, 11, 1, 0, clock)).toISOString(),
  title: "Kindred",
  creator: "Octavia E. Butler",
  year: 1979,
  kind: "book_fiction",
  pages: 264,
  state: "active",
  percent: 25,
  startedAt: "2026-12-01",
  finishedAt: null,
  lastReadAt: "2026-12-19",
  timeMins: 100,
  highlights: [],
  ...patch,
});
const shelf = (...items: MediaItem[]): Library => ({ ...emptyLibrary(), items });
/** One report after another, as they would arrive. */
function read(start: MediaItem | null, ...reports: ReaderReport[]): MediaItem {
  let library = start ? shelf(start) : shelf();
  for (const r of reports) {
    const news = takeReports(library, [r], NOW);
    library = shelf(...library.items.filter((i) => !news.some((n) => n.id === i.id)), ...news);
  }
  expect(library.items).toHaveLength(1);
  return library.items[0]!;
}

describe("a book from the e-reader", () => {
  it("comes in on its own, with its place, time and dates", () => {
    const item = read(null, report());
    expect(item).toMatchObject({ id: readerItemId("k1"), title: "Kindred", status: "active", format: "Ebook", totalUnits: 264 });
    expect(item.runs).toMatchObject([{ percent: 25, progress: 66, timeMins: 100, startedAt: "2026-12-01", finishedAt: null }]);
    expect(followsReader(item)).toBe(true);
  });
  it("moves along, and finishes when the reader says so", () => {
    const item = read(null, report(), report({ percent: 60, timeMins: 200 }), report({ state: "finished", percent: 100, finishedAt: "2026-12-18", timeMins: 380 }));
    expect(item.status).toBe("finished");
    expect(item.runs).toMatchObject([{ percent: 100, progress: 264, timeMins: 380, finishedAt: "2026-12-18" }]);
  });
  it("starts another reading when a finished book is begun again", () => {
    const item = read(null, report({ state: "finished", percent: 100, finishedAt: "2026-06-01", timeMins: 380 }), report({ percent: 3, timeMins: 400 }));
    expect(item.status).toBe("active");
    expect(item.runs).toMatchObject([{ number: 1, timeMins: 380 }, { number: 2, percent: 3, timeMins: 20, startedAt: "2026-12-19" }]);
  });
  it("does not start over just because the last pages were opened", () => {
    expect(read(null, report({ state: "finished", percent: 100 }), report({ percent: 97 })).runs).toHaveLength(1);
  });
  it("goes to the title already on the shelf, with or without its subtitle", () => {
    const mine = makeItem({ kind: "book_nonfiction", title: "Four Thousand Weeks", creator: "Oliver Burkeman", totalUnits: 288 });
    const theirs = { title: "Four Thousand Weeks: Time Management for Mortals", creator: "Burkeman, Oliver" };
    expect(read(mine, report(theirs))).toMatchObject({ id: mine.id, title: "Four Thousand Weeks", totalUnits: 288, status: "active" });
    const other = makeItem({ kind: "book_fiction", title: "Four Thousand Weeks", creator: "Someone Else" });
    expect(takeReports(shelf(other), [report(theirs)], NOW)[0]?.id).toBe(readerItemId("k1"));
  });
  it("only gives its quotes to a copy on paper", () => {
    const paper = startRun("2026-12-10")(makeItem({ kind: "book_fiction", title: "Kindred", format: "Physical", totalUnits: 300 }));
    const item = read(paper, report({ highlights: [quote("a")] }));
    expect(item.runs).toEqual(paper.runs);
    expect(item.highlights).toHaveLength(1);
    expect(followsReader(item)).toBe(false);
  });
  it("goes back to the e-reader by itself, and never behind what was read on paper", () => {
    const kindle = read(null, report());
    const paper = switchCopy({ format: "Physical", edition: "" })(kindle);
    // From page 66 to 132 on paper, in an hour.
    const later = { ...paper, runs: paper.runs.map((r) => ({ ...r, progress: 132, timeMins: 160 })) };
    expect(read(later, report()).format).toBe("Physical");
    const behind = read(later, report({ percent: 27, timeMins: 110 }));
    expect(behind).toMatchObject({ format: "Ebook", runs: [{ percent: 50, timeMins: 170 }] });
    const ahead = read(behind, report({ percent: 55, timeMins: 130 }));
    expect(ahead).toMatchObject({ format: "Ebook", runs: [{ percent: 55, timeMins: 190 }] });
    expect(currentRun(read(ahead, report({ percent: 40, timeMins: 131 })))?.percent).toBe(40);
  });
  it("counts what was read on paper and never written down, at the pace of the book", () => {
    const kindle = read(null, report());
    const both = switchCopy({ format: "Ebook", edition: "" })(switchCopy({ format: "Physical", edition: "" })(kindle));
    // From page 66 to 198 in 10 minutes: 132 pages take 200.
    const jump = report({ percent: 75, timeMins: 110 });
    expect(currentRun(read(both, jump))).toMatchObject({ percent: 75, timeMins: 300 });
    // The next pages, read in the e-reader, are its own time again.
    expect(currentRun(read(both, jump, report({ percent: 80, timeMins: 130 })))?.timeMins).toBe(320);
    // Only a few pages, a fast evening, or a book there is no paper copy of.
    expect(currentRun(read(both, report({ percent: 29, timeMins: 101 })))?.timeMins).toBe(101);
    expect(currentRun(read(both, report({ percent: 75, timeMins: 180 })))?.timeMins).toBe(180);
    expect(currentRun(read(kindle, jump))?.timeMins).toBe(110);
  });
  it("respects what you decide here until it is read again", () => {
    const first = read(null, report());
    const down = { ...first, status: "dropped" as const };
    expect(read(down, report({ highlights: [quote("a")] })).status).toBe("dropped");
    expect(read(down, report({ percent: 40 })).status).toBe("active");
    const done = read(null, report({ state: "finished", percent: 100 }));
    expect(read(reopen(done), report({ state: "finished", percent: 100, timeMins: 101 })).status).toBe("active");
    const mine = finishRun("2026-05-01")(makeItem({ kind: "book_fiction", title: "Kindred", format: "Ebook", runs: [makeRun({ startedAt: "2026-04-01" })] }));
    expect(currentRun(read(mine, report({ percent: 97 })))?.finishedAt).toBe("2026-05-01");
  });
  it("is put down when it was left long ago, and skipped when barely opened", () => {
    expect(read(null, report({ lastReadAt: "2026-01-02" })).status).toBe("dropped");
    expect(takeReports(shelf(), [report({ percent: 0, timeMins: 1 })], NOW)).toEqual([]);
  });
  it("stays off the shelf after you remove it, unless you go on reading", () => {
    const library = { ...shelf(), tombstones: { [readerItemId("k1")]: "2026-12-19T10:00:00.000Z" } };
    expect(takeReports(library, [report()], NOW)).toEqual([]);
    expect(takeReports(library, [report({ lastReadAt: "2026-12-20" })], NOW)).toHaveLength(1);
  });
  it("is taken in once, and an older copy of the file says nothing", () => {
    const old = report({ bookId: "k0", percent: 10 });
    const r = report();
    const item = read(null, r);
    expect(readerStamps(shelf(item)).get("k1")).toBe(r.stamp);
    expect(takeReports(shelf(item), [r, old], NOW)).toEqual([]);
  });
});

describe("highlights from the e-reader", () => {
  const ids = (item: MediaItem): string[] => item.highlights.map((h) => h.id);
  it("follow it: a mistake undone there goes from here, even the only one", () => {
    expect(ids(read(null, report({ highlights: [quote("a"), quote("b")] }), report({ highlights: [quote("a")] })))).toEqual(["a"]);
    expect(ids(read(null, report({ highlights: [quote("a")] }), report({ highlights: [], timeMins: 101 })))).toEqual([]);
  });
  it("survive a reader that was reset, or a book deleted and put back, for good", () => {
    const full = report({ percent: 80, timeMins: 300, highlights: [quote("a"), quote("b")] });
    const back = report({ percent: 2, timeMins: 5 });
    expect(ids(read(null, full, back))).toEqual(["a", "b"]);
    const later = read(null, full, back, report({ percent: 5, timeMins: 20, highlights: [quote("c")] }), report({ percent: 9, timeMins: 30, highlights: [quote("c"), quote("d")] }));
    expect(ids(later)).toEqual(["c", "d", "a", "b"]);
    // The reader has them no more, so they can be tidied up here.
    expect(ids(removeQuote("a")(later))).toEqual(["c", "d", "b"]);
    expect(ids(read(later, report({ percent: 10, timeMins: 40, highlights: [quote("a"), quote("c"), quote("d")] })))).toEqual(["a", "c", "d", "b"]);
  });
  it("survive when several are gone at once, however far the book is by then", () => {
    const three = report({ percent: 40, highlights: [quote("a"), quote("b"), quote("c")] });
    expect(ids(read(null, three, report({ percent: 60, timeMins: 900 })))).toEqual(["a", "b", "c"]);
  });
  it("keep your star when the note changes", () => {
    const starred = toggleStar("a")(read(null, report({ highlights: [quote("a"), quote("b")] })));
    const item = read(starred, report({ highlights: [quote("a", { note: "New note" }), quote("b")] }));
    expect(favoriteQuote(item)).toMatchObject({ id: "a", note: "New note" });
    expect(toggleStar("b")(item).highlights.map((h) => h.starred)).toEqual([false, true]);
  });
  it("cannot be changed or removed here, but typed ones can", () => {
    const item = writeQuote({ text: "Mine", note: "", chapter: "", page: "9" }, NOW)(read(null, report({ highlights: [quote("a")] })));
    const typed = item.highlights[1]!;
    expect(writeQuote({ text: "Fixed", note: "", chapter: "", page: null }, NOW, typed.id)(item).highlights[1]?.text).toBe("Fixed");
    expect(ids(removeQuote(typed.id)(item))).toEqual(["a"]);
    expect(ids(read(item, report({ highlights: [quote("a")] })))).toEqual(["a", typed.id]);
  });
});

describe("quotes changed in shelf", () => {
  const words = { text: "Corrected", note: "Mine", chapter: "", page: "3" };
  const three = () => report({ highlights: [quote("a"), quote("b"), quote("c")] });
  it("are not undone by the e-reader, nor taken away by it", () => {
    const item = writeQuote(words, NOW, "a")(read(null, three()));
    const again = read(item, report({ timeMins: 200, highlights: [quote("a", { note: "Theirs" }), quote("b", { note: "New" })] }));
    expect(again.highlights.map((h) => [h.id, h.text, h.note])).toEqual([["a", "Corrected", "Mine"], ["b", "Quote b", "New"]]);
    expect(read(again, report({ timeMins: 300, highlights: [quote("b")] })).highlights.map((h) => h.id)).toEqual(["b", "a"]);
  });
  it("stay removed, while new ones keep coming", () => {
    const item = removeQuote("a")(read(null, three()));
    expect(read(item, report({ timeMins: 200, highlights: [quote("a"), quote("b"), quote("c"), quote("d")] })).highlights.map((h) => h.id)).toEqual(["b", "c", "d"]);
  });
});

describe("things to look up", () => {
  const lookup = (id: string, at: string, done = false) => quote(id, { kind: "lookup", at, done });
  const book = (title: string, highlights: Highlight[]) => makeItem({ kind: "book_fiction", title, highlights });
  it("come from every book, the one marked last first, and the done ones apart", () => {
    const list = toLookUp([book("Old", [lookup("a", "2026-01-01")]), book("None", [quote("q")]), book("New", [lookup("b", "2026-02-01"), lookup("c", "2026-02-02", true)])]);
    expect(list.map((b) => [b.item.title, b.waiting.map((h) => h.id), b.done.map((h) => h.id)])).toEqual([["New", ["b"], ["c"]], ["Old", ["a"], []]]);
  });
  it("stay ticked when the e-reader speaks again, and can be unticked", () => {
    const item = toggleDone("a")(read(null, report({ highlights: [lookup("a", NOW)] })));
    const again = read(item, report({ timeMins: 200, highlights: [lookup("a", NOW)] }));
    expect(again.highlights[0]?.done).toBe(true);
    expect(read(toggleDone("a")(again), report({ timeMins: 300, highlights: [lookup("a", NOW, true)] })).highlights[0]?.done).toBe(false);
  });
});

describe("looking through quotes", () => {
  const quotes = [quote("a", { text: "Olhos de ressaca? Vá, de ressaca.", note: "Início", chapter: "XXXII" }), quote("b", { text: "コンビニ", kind: "lookup" })];
  const found = (query: string) => searchQuotes(quotes, query).map((h) => h.id);
  it("ignores accents and capitals, in quotes, notes and chapters", () => {
    expect([found("RESSACA va"), found("inicio"), found("xxxii"), found("コンビニ"), found("nada"), found("")]).toEqual([["a"], ["a"], ["a"], ["b"], [], ["a", "b"]]);
  });
  it("marks what matched with its own accents", () => {
    expect(markMatches("Vá já", ["ja"])).toEqual([{ text: "Vá ", hit: false }, { text: "já", hit: true }]);
    expect(markMatches("aaa", [""])).toEqual([{ text: "aaa", hit: false }]);
  });
  it("take the place of the same words from old notes, and keep the others", () => {
    const old = (id: string) => quote(`note-${id}`, { synced: false });
    const mine = makeItem({ kind: "book_fiction", title: "Livro", format: "Ebook", highlights: [old("a"), old("b")] });
    const [item] = takeReports({ ...emptyLibrary(), items: [mine] }, [report({ title: "Livro", highlights: [quote("k", { text: "quote note-a." })] })], NOW);
    expect(item!.highlights.map((h) => [h.id, h.synced])).toEqual([["k", true], ["note-b", false]]);
  });
  it("groups by chapter in the order of the book, typed ones by page", () => {
    const chapters = byChapter([quote("a", { chapter: "One" }), quote("b", { chapter: "Two" }), quote("d", { chapter: "One", page: "20", synced: false }), quote("c", { chapter: "One", page: "3", synced: false })]);
    expect(chapters.map((c) => [c.name, c.quotes.map((q) => q.id)])).toEqual([["One", ["a", "c", "d"]], ["Two", ["b"]]]);
  });
  it("keeps an audiobook's time where a page would be, in order", () => {
    expect([minutesOf(timeMark(65)), timeMark(65), minutesOf("65"), minutesOf(null)]).toEqual([65, "1:05", null, null]);
    expect(byChapter(["10:00", "2:30", "0:05"].map((page) => quote(page, { page, synced: false })))[0]?.quotes.map((q) => q.id)).toEqual(["0:05", "2:30", "10:00"]);
  });
});
