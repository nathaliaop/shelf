import { describe, expect, it } from "vitest";
import { removeQuote, writeQuote } from "@/domain/highlights";
import { makeItem, makeRun } from "@/domain/factory";
import { bringAll } from "@/services/imports/bringIn";
import { parseNotes } from "@/services/imports/notes";

const NOW = "2026-12-30";
const note = (title: string, body: string, more = ""): { name: string; text: string } => ({
  name: `Exlibris/${title}.md`,
  text: `---\ntitle: "${title}"\nauthor: Ana Autora\nyear: 1999\ncategory: technical\nstatus: complete\nstarted_at: "01/02/2024"\nfinished_at: 05/02/2024\n${more}tags:\n  - books\n---\n\n${body}`,
});
const only = (body: string) => parseNotes([note("Livro", body)])[0]!;
const LIMIT = "<You have reached the clipping limit for this item>";

describe("Obsidian notes", () => {
  it("read a book with its quotes, days, pages, notes and chapters", () => {
    const past = only("## Highlights\n\n*01/02/2024 · p. 7*\n> Uma linha\n>\n> outra\n\n**Note:** Pensei nisso\nde novo\nde novo\n\n---\n\n*05/02/2024*\n> Sem página\n\n## Capítulo 2\n\n*05/02/2024 · 1:05*\n> Ouvida\n");
    expect(past).toMatchObject({ title: "Livro", creator: "Ana Autora", year: 1999, bookKind: "book_technical", state: "finished", startedAt: "2024-02-01", finishedAt: "2024-02-05" });
    expect(past.highlights.map((h) => [h.text, h.note, h.page, h.at, h.chapter])).toEqual([
      ["Uma linha\n\noutra", "Pensei nisso\nde novo", "7", "2024-02-01", ""],
      ["Sem página", "", null, "2024-02-05", ""],
      ["Ouvida", "", "1:05", "2024-02-05", "Capítulo 2"],
    ]);
  });
  it("leave out what exlibris writes, your own text, callouts and other notes", () => {
    const body = "<!-- exlibris:highlights:start -->\n## Um\n\n> Do Kindle\n<!-- exlibris:highlights:end -->\n\nMeu resumo do livro.\n\n> [!tip] Ideia minha\n\n> Escrita à mão\n\n<!-- exlibris:shelf:start -->\n> Do shelf\n<!-- exlibris:shelf:end -->\n";
    expect(only(body).highlights.map((h) => h.text)).toEqual(["Escrita à mão"]);
    expect(parseNotes([{ name: "rabbit_hole.md", text: '---\ntitle: "Rabbit Hole"\n---\n\n> algo' }, { name: "solta.md", text: "> algo" }])).toEqual([]);
  });
  it("drop the Kindle's limit message and quotes marked twice on one day, but never a note", () => {
    const day = (text: string, extra = "") => `*01/02/2024*\n> ${text}\n${extra}\n---\n\n`;
    const past = only(day(LIMIT) + day(`Cortada no ${LIMIT}`) + day("uma frase") + day("Começo de uma frase inteira.") + day("frase", "\n**Note:** Olha\n") + "*02/02/2024*\n> frase inteira\n");
    expect(past.highlights.map((h) => h.text)).toEqual(["Cortada no…", "Começo de uma frase inteira.", "frase", "frase inteira"]);
  });
});

describe("Books from notes", () => {
  const books = (texts: Record<string, string[]>) => parseNotes(Object.entries(texts).map(([title, quotes]) => note(title, quotes.map((q) => `*01/02/2024*\n> ${q}\n`).join("\n---\n\n"))));
  it("go on the shelf once, and are changed here from then on", () => {
    const [item] = bringAll(books({ Livro: ["Primeira", "Segunda"] }), [], [], NOW);
    expect(item).toMatchObject({ kind: "book_technical", format: "Ebook", status: "finished", runs: [{ startedAt: "2024-02-01", finishedAt: "2024-02-05" }] });
    expect(bringAll(books({ Livro: ["Primeira", "Segunda"] }), [], [item!], NOW)).toEqual([]);
    const [first, second] = item!.highlights;
    const changed = writeQuote({ ...first!, text: "Corrigida" }, NOW, first!.id)(item!);
    expect(changed.highlights).toEqual([{ ...first, text: "Corrigida", edited: true }, second]);
    expect(bringAll(books({ Livro: ["Primeira", "Segunda"] }), [], [changed], NOW)).toEqual([]);
    expect(bringAll(books({ Livro: ["Primeira", "Segunda", "Nova"] }), [], [changed], NOW)[0]?.highlights.map((h) => h.text)).toEqual(["Corrigida", "Segunda", "Nova"]);
  });
  it("bring the cover written in the note, unless you chose another", () => {
    const [past] = parseNotes([note("Livro", "> Uma", "cover: https://covers.test/a.jpg\n")]);
    const [item] = bringAll([past!], [], [], NOW);
    expect(item?.coverUrl).toBe("https://covers.test/a.jpg");
    expect(bringAll([past!], [], [{ ...item!, coverUrl: null }], NOW)[0]?.coverUrl).toBe("https://covers.test/a.jpg");
    expect(bringAll([past!], [], [{ ...item!, coverUrl: "https://mine.test/b.jpg" }], NOW)).toEqual([]);
    expect(parseNotes([note("Livro", "> Uma", "cover: javascript:alert(1)\n")])[0]?.coverUrl).toBeNull();
  });
  it("do not bring back a quote you removed", () => {
    const [item] = bringAll(books({ Livro: ["Primeira", "Segunda"] }), [], [], NOW);
    const removed = removeQuote(item!.highlights[0]!.id)(item!);
    expect(bringAll(books({ Livro: ["Primeira", "Segunda", "Nova"] }), [], [removed], NOW)[0]?.highlights.map((h) => h.text)).toEqual(["Segunda", "Nova"]);
  });
  it("give their quotes to a book you have, without repeating the e-reader's or touching the rest", () => {
    const mine = makeItem({
      kind: "book_fiction",
      title: "Livro: o subtítulo",
      creator: "Ana Autora",
      status: "active",
      runs: [makeRun()],
      highlights: [{ id: "k", text: "Primeira!", note: "", chapter: "", page: null, at: null, kind: "quote", starred: true, synced: true, edited: false, done: false }],
    });
    expect(bringAll(books({ Livro: ["Primeira", "Segunda"] }), [], [mine], NOW)).toEqual([{ ...mine, highlights: [mine.highlights[0], expect.objectContaining({ text: "Segunda", synced: false })] }]);
  });
  it("stay apart from another translation, whatever the catalogue says", () => {
    const hit = { source: "openlibrary" as const, externalId: "OL1", kind: "book_fiction" as const, title: "The Stranger", subtitle: "O estrangeiro", creator: "", year: 1942, coverUrl: null };
    const found = { hit, details: null };
    const all = books({ "O estrangeiro": ["Hoje"], "The Stranger": ["Today"] });
    const items = bringAll(all, [found, found], [], NOW);
    expect(items.map((i) => [i.title, i.kind, i.highlights.length])).toEqual([["O estrangeiro", "book_technical", 1], ["The Stranger", "book_technical", 1]]);
    expect(bringAll(all, [found, found], items, NOW)).toEqual([]);
  });
});
