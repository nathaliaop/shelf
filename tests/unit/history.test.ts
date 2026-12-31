import { isCaughtUp } from "@/domain/progress";
import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { makeItem, makeRun } from "@/domain/factory";
import { bringIn, findOwn, type Found } from "@/services/imports/bringIn";
import { parseCsv } from "@/services/imports/csv";
import { isUnstarted, parseHistory, toDay } from "@/services/imports/history";
import { readTexts } from "@/services/imports/zip";

const NOW = "2026-12-30";
const only = (name: string, text: string) => {
  const all = parseHistory([{ name, text }]);
  expect(all).toHaveLength(1);
  return all[0]!;
};

/** A zip as other programs make them, without the parts nobody checks. */
function zip(files: Record<string, string>): Uint8Array<ArrayBuffer> {
  const local: Buffer[] = [];
  const central: Buffer[] = [];
  let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const packed = deflateRawSync(Buffer.from(text));
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0);
    head.writeUInt16LE(name.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(8, 10);
    entry.writeUInt32LE(packed.length, 20);
    entry.writeUInt16LE(name.length, 28);
    entry.writeUInt32LE(at, 42);
    local.push(head, Buffer.from(name), packed);
    central.push(entry, Buffer.from(name));
    at += 30 + name.length + packed.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(central.length / 2, 10);
  end.writeUInt32LE(at, 16);
  return new Uint8Array(Buffer.concat([...local, ...central, end]));
}

describe("CSV files", () => {
  it("reads quotes, line breaks inside a cell, semicolons and accents in the columns", () => {
    expect(parseCsv('\uFEFFTítulo;Data de Leitura\r\n"Um; ""dois""\ntrês";01/02/2024\r\n\r\n')).toEqual([{ titulo: 'Um; "dois"\ntrês', data_de_leitura: "01/02/2024" }]);
  });
  it("reads days however they are written", () => {
    expect(["2024/02/01", "01/02/2024", "02/13/2024", "2024-02-01", "2024-02-01 12:00:00", "31/02/2024", "", "ontem"].map(toDay)).toEqual([
      "2024-02-01",
      "2024-02-01",
      "2024-02-13",
      "2024-02-01",
      "2024-02-01",
      null,
      null,
      null,
    ]);
  });
});

const TV_TIME = {
  "gdpr/tracking-prod-records-v2.csv": `key,series_name,s_id,season_number,episode_number,s_no,ep_no,created_at,is_archived,is_for_later,most_recent_ep_watched
tracking-stats,,,,,,,,,,
user-series-1,"Love, Death & Robots",357888,,,,,2024-01-01 12:00:00,false,false,map[ep_id:7.428568e+06 ep_no:2 s_no:1]
watch-episode-1,"Love, Death & Robots",357888,1,1,,,2024-01-02 12:00:00,,,
watch-episode-2,"Love, Death & Robots",357888,,,1,2,2024-01-03 12:00:00,,,
rewatch-episode-2,"Love, Death & Robots",357888,,,1,2,2025-01-03 12:00:00,,,
watch-episode-0,"Love, Death & Robots",357888,0,3,,,2024-01-03 12:00:00,,,
user-series-2,Severance,371980,,,,,2024-01-01 12:00:00,false,true,`,
  "gdpr/seen_episode_latest.csv": `episode_season_number,episode_number,user_id,episode_id,created_at,updated_at,tv_show_name
1,2,1,1,2025-01-03 12:00:00,2025-01-03 12:00:00,"Love, Death & Robots"
1,3,1,1,2025-01-04 12:00:00,2025-01-04 12:00:00,"Love, Death & Robots"`,
  "gdpr/tracking-prod-records.csv": `type,entity_type,uuid,movie_name,release_date,created_at,rewatch_count
follow,movie,a,Parasite,2019-05-30 00:00:00,2024-05-01 12:00:00,
towatch,movie,a,Parasite,2019-05-30 00:00:00,2024-05-01 12:00:00,
watch,movie,a,Parasite,2019-05-30 00:00:00,2024-05-02 12:00:00,1
towatch,movie,b,Dune,2021-09-15 00:00:00,2024-05-01 12:00:00,
count-watch-movie,,,,,,`,
  "gdpr/comments-prod-comments.csv": "series_name,text\nLost,nice",
};

describe("TV Time and Bingers", () => {
  it("reads TV Time's zip: episodes once each, movies in one piece, and nobody's comments", async () => {
    const files = await readTexts([new File([zip(TV_TIME)], "gdpr-data.zip")]);
    const [robots, severance, parasite, dune, ...rest] = parseHistory(files);
    expect(rest).toEqual([]);
    expect(robots).toMatchObject({ kind: "tv", title: "Love, Death & Robots", tvdb: "357888" });
    expect(robots!.episodes).toEqual([
      { season: 1, number: 1, days: ["2024-01-02"] },
      { season: 1, number: 2, days: ["2024-01-03", "2025-01-03"] },
      { season: 1, number: 3, days: ["2025-01-04"] },
    ]);
    expect(severance).toMatchObject({ title: "Severance", state: "queued", episodes: [] });
    expect(parasite).toMatchObject({ kind: "movie", title: "Parasite", year: 2019, state: "finished", finishedAt: "2024-05-02" });
    expect(dune).toMatchObject({ title: "Dune", state: "queued" });
  });
  it("reads another app's tables by the names of their columns", () => {
    const all = parseHistory([
      { name: "episodes.csv", text: "show_name,season_number,episode_number,watched_at,tmdb_id\nDark,1,1,2023-03-04T12:00:00Z,70523" },
      { name: "movies_watchlist.csv", text: "title,year\nHeat,1995" },
      { name: "movies.csv", text: "title,year,watched_at\nAlien,1979,2023-03-05" },
      { name: "ratings.csv", text: "title,rating\nCats,1" },
    ]);
    expect(all.map((p) => [p.kind, p.title, p.state, p.tmdb, p.episodes.length, p.finishedAt])).toEqual([
      ["tv", "Dark", null, "70523", 1, null],
      ["movie", "Heat", "queued", "", 0, null],
      ["movie", "Alien", "finished", "", 0, "2023-03-05"],
    ]);
  });
  it("puts Bingers' two tables together, whichever has the year", () => {
    const all = parseHistory([
      { name: "watches.csv", text: "type,title,tvdb_id,tmdb_id,season_number,episode_number,first_watched_at,last_watched_at,plays\nmovie,Ghostbusters,,620,,,2024-01-02T12:00:00.000Z,2024-01-02T12:00:00.000Z,1\nepisode,Dark,1,70523,1,1,2024-01-02T12:00:00.000Z,2024-01-02T12:00:00.000Z,1" },
      { name: "library.csv", text: "type,title,original_title,year,tvdb_id,tmdb_id,favorite,list_status\nmovie,Ghostbusters,,2016,,43074,no,following\nmovie,Ghostbusters,,1984,,620,yes,following\nshow,Dark,,2017,1,70523,no,stopped\nshow,Lost,,2004,2,4607,no,watching" },
    ]);
    expect(all.map((p) => [p.title, p.tmdb, p.year, p.state, p.favorite, p.finishedAt, isUnstarted(p)])).toEqual([
      ["Ghostbusters", "620", 1984, "finished", true, "2024-01-02", false],
      ["Dark", "70523", null, "dropped", false, null, false],
      ["Ghostbusters", "43074", 2016, "queued", false, null, true],
      ["Lost", "4607", null, "active", false, null, true],
    ]);
  });
  it("keeps the day hundreds of episodes were ticked off only where there is no other", () => {
    const rows = Array.from({ length: 61 }, (_, i) => `Dark,1,${i + 1},2015-10-05`).join("\n");
    const past = only("episodes.csv", `show_name,season,episode,watched_at\n${rows}\nDark,1,62,2015-10-06`);
    expect(past.episodes.map((e) => e.days).slice(-2)).toEqual([["2015-10-05"], ["2015-10-06"]]);
  });
  it("takes the real day of an episode over the one it was ticked off", () => {
    const rows = Array.from({ length: 61 }, (_, i) => `Dark,1,${i + 1},2015-10-05`);
    const past = only("episodes.csv", `show_name,season,episode,watched_at\n${rows.join("\n")}\nDark,1,1,2017-12-01`);
    expect(past.episodes.slice(0, 2).map((e) => e.days)).toEqual([["2017-12-01"], ["2015-10-05"]]);
  });
  it("says so when there is nothing to read", () => {
    expect(() => parseHistory([{ name: "x.csv", text: "a,b\n1,2" }])).toThrow(/nothing in this file/);
  });
});

describe("books", () => {
  it("reads Skoob's words and Goodreads' columns", () => {
    expect(only("skoob.csv", "Título;Autor;ISBN;Status;Data de leitura;Páginas\nTorto Arado;Itamar Vieira Junior;978-65-80309-31-3;Lido;10/01/2024;264")).toMatchObject({
      kind: "book",
      title: "Torto Arado",
      isbn: "9786580309313",
      pages: 264,
      state: "finished",
      finishedAt: "2024-01-10",
    });
    expect(only("goodreads.csv", 'Title,Author,ISBN13,Exclusive Shelf,Date Read,My Review\n"The Wise Man\'s Fear (The Kingkiller Chronicle, #2)",Patrick Rothfuss,"=""9780756404734""",to-read,,')).toMatchObject({
      title: "The Wise Man's Fear",
      isbn: "9780756404734",
      state: "queued",
    });
  });
  it("reads its other file, made for Livrim, where the day a book was added is only the day of the export", () => {
    const head = "Book Id,Title,Author,ISBN,ISBN13,My Rating,Number of Pages,Year Published,Date Read,Date Added,Bookshelves,Exclusive Shelf,Read Count";
    const rows = ['1,Gatos \\u0026 Cães (Coleção Leste),Ana,"=""8532508731""","=""9788532508737""",0,191,1998,,2026/12/30,skoob-favoritos,,0', '2,Mar (Onda #1),Bia,"=""B00AICQ95A""","=""""",0,90,2012,2026/10/09,2026/12/30,,read,1'];
    expect(parseHistory([{ name: "livrim.csv", text: [head, ...rows].join("\n") }])).toMatchObject([
      { title: "Gatos & Cães", isbn: "9788532508737", pages: 191, state: "finished", favorite: true, finishedAt: null },
      { title: "Mar", isbn: "B00AICQ95A", pages: 90, state: "finished", favorite: false, finishedAt: "2026-10-09" },
    ]);
  });
  it("reads the file of the Skoob extension, which leaves a favourite without a state", () => {
    const head = "Title, Author, ISBN, My Rating, Average Rating, Publisher, Binding, Year Published, Original Publication Year, Date Read, Date Added,Shelves, Bookshelves, My Review";
    const rows = ["A,Ana,8532508731,0,4,Rocco,,2017,,,,currently-reading,,", "B,Bia,853250874X,5,4,Rocco,,2017,,,,,skoob-favoritos,", "C,Caio,8532508732,0,4,Rocco,,2017,,,,read,,", "D,Davi,8532508733,0,4,Rocco,,2017,,,,to-read,,"];
    expect(parseHistory([{ name: "skoob.csv", text: [head, ...rows].join("\r\n") }]).map((p) => [p.title, p.state, p.favorite])).toEqual([
      ["A", "active", false],
      ["B", "finished", true],
      ["C", "finished", false],
      ["D", "queued", false],
    ]);
  });
  it.each([
    ["Quero ler", "queued"],
    ["Lendo", "active"],
    ["Relendo", "active"],
    ["Abandonei", "dropped"],
    ["read", "finished"],
    ["currently-reading", "active"],
  ])("takes %s as %s", (word, state) => {
    expect(only("s.csv", `Título,Autor,Status\nX,Y,${word}`).state).toBe(state);
  });
});

const episode = (number: number, airDate: string) => ({ id: `s1e${number}`, season: 1, number, title: `Part ${number}`, mins: 20, airDate });
const found = (episodes: ReturnType<typeof episode>[]): Found => ({
  hit: { source: "tmdb", externalId: "9", kind: "tv", title: "Escuro", subtitle: "Dark", creator: "", year: 2017, coverUrl: "c" },
  details: { country: "DE", episodes },
});
const dark = (rows: string) => only("episodes.csv", `show_name,season,episode,watched_at\n${rows}`);

describe("bringing a title in", () => {
  const two = [episode(1, "2020-01-01"), episode(2, "2020-01-08")];
  it("finishes a show whose every episode was seen, on the day of the last one", () => {
    const item = bringIn(dark("Dark,1,1,2021-01-01\nDark,1,2,2021-01-05"), found(two), null, NOW);
    expect(item).toMatchObject({ title: "Escuro", subtitle: "Dark", status: "finished", coverUrl: "c", country: "DE" });
    expect(item.runs).toMatchObject([{ startedAt: "2021-01-01", finishedAt: "2021-01-05", timeMins: 40 }]);
  });
  it("keeps a show going while it is recent, and puts down one left years ago", () => {
    expect(bringIn(dark("Dark,1,1,2026-12-01"), found(two), null, NOW).status).toBe("active");
    expect(bringIn(dark("Dark,1,1,2021-01-01"), found(two), null, NOW).status).toBe("dropped");
  });
  it("waits for episodes still to come", () => {
    expect(bringIn(dark("Dark,1,1,2021-01-01"), found([episode(1, "2020-01-01"), episode(2, "2027-05-01")]), null, NOW).status).toBe("active");
  });
  it("counts a second watch only when all of it was seen again", () => {
    expect(bringIn(dark("Dark,1,1,2021-01-01\nDark,1,2,2021-01-05\nDark,1,1,2022-01-01\nDark,1,2,2022-01-05"), found(two), null, NOW).runs.map((r) => r.finishedAt)).toEqual(["2021-01-05", "2022-01-05"]);
    expect(bringIn(dark("Dark,1,1,2021-01-01\nDark,1,2,2021-01-05\nDark,1,1,2022-01-01"), found(two), null, NOW).runs).toHaveLength(1);
  });
  it("follows the order when the catalogue cuts the seasons elsewhere", () => {
    const long = Array.from({ length: 6 }, (_, i) => episode(i + 1, "2020-01-01"));
    const cut = dark([1, 2, 3].flatMap((s) => [1, 2].map((n) => `Dark,${s},${n},2021-0${s}-0${n}`)).join("\n"));
    const item = bringIn(cut, found(long), null, NOW);
    expect(item).toMatchObject({ status: "finished", runs: [{ startedAt: "2021-01-01", finishedAt: "2021-03-02", progress: 6 }] });
    expect(item.episodes).toHaveLength(6);
    expect(bringIn(cut, found(long), item, NOW)).toBe(item);
  });
  it("does not mix two shows of the same name", () => {
    const past = dark("Dark,1,1,2021-01-01");
    const other = makeItem({ kind: "tv", title: "Dark", source: "tmdb", externalId: "8" });
    expect(findOwn(past, found(two), [other])).toBeNull();
  });
  it("keeps a show you stopped as put down, even when no catalogue knows it", () => {
    const past = { ...dark("Dark,1,1,2021-01-01"), state: "dropped" as const };
    expect(bringIn(past, null, null, NOW).status).toBe("dropped");
  });
  it("leaves the days out when the file does not know them", () => {
    const past = dark("Dark,1,1,2021-01-01\nDark,1,2,2021-01-05");
    past.episodes.forEach((e) => (e.days = []));
    expect(bringIn(past, found(two), null, NOW)).toMatchObject({ status: "finished", runs: [{ startedAt: null, finishedAt: null, timeMins: 40 }] });
  });
  it("dates a show whose episodes are all ticked already, where nobody had said when", () => {
    const past = dark("Dark,1,1,2021-01-01\nDark,1,2,2021-01-05");
    const undated = { ...past, episodes: past.episodes.map((e) => ({ ...e, days: [] })) };
    const mine = bringIn(undated, found(two), null, NOW);
    const item = bringIn(past, null, mine, NOW);
    expect(item.runs).toMatchObject([{ startedAt: "2021-01-01", finishedAt: "2021-01-05", watched: [{ at: "2021-01-01" }, { at: "2021-01-05" }] }]);
    expect(bringIn(undated, null, item, NOW)).toBe(item);
  });
  it("adds only what is missing to a title you have, and nothing the second time", () => {
    const past = dark("Dark,1,1,2021-01-01\nDark,1,2,2021-01-05");
    const mine = makeItem({ kind: "tv", title: "Dark", status: "active", episodes: two, runs: [makeRun({ notes: "mine", watched: [{ episodeId: "s1e1", at: "2020-12-01" }] })] });
    expect(findOwn(past, null, [mine])).toBe(mine);
    const item = bringIn(past, found(two), mine, NOW);
    expect(item).toMatchObject({ id: mine.id, title: "Dark", status: "finished" });
    expect(item.runs).toMatchObject([{ notes: "mine", startedAt: "2020-12-01", watched: [{ episodeId: "s1e1", at: "2020-12-01" }, { episodeId: "s1e2", at: "2021-01-05" }] }]);
    expect(findOwn(past, found(two), [item])).toBe(item);
    expect(bringIn(past, found(two), item, NOW)).toBe(item);
  });
  it("leaves a book you already read alone, and makes no day up for one without a date", () => {
    const past = only("s.csv", "Título,Autor,Status\nDuna,Frank Herbert,Lido");
    expect(bringIn(past, null, null, NOW)).toMatchObject({ kind: "book_fiction", status: "finished", runs: [] });
    const mine = makeItem({ kind: "book_fiction", title: "Duna", status: "active", runs: [makeRun()] });
    expect(bringIn(past, null, findOwn(past, null, [mine]), NOW)).toBe(mine);
  });
});

it("gives a book the cover of the edition in the file, but never over your own photo", () => {
  const past = { ...only("s.csv", "Title,Author,ISBN\nDuna,Frank Herbert,9788576573135"), coverUrl: "https://shop/duna.jpg" };
  const mine = (coverUrl: string | null) => bringIn(past, null, makeItem({ kind: "book_fiction", title: "Duna", coverUrl }), NOW).coverUrl;
  expect(mine(null)).toBe("https://shop/duna.jpg");
  expect(mine("https://covers.openlibrary.org/b/id/1-L.jpg")).toBe("https://shop/duna.jpg");
  expect(mine("data:image/jpeg;base64,x")).toBe("data:image/jpeg;base64,x");
});

it("a show with every known episode seen has nothing to be next", () => {
  const show = bringIn(only("episodes.csv", "show_name,season_number,episode_number,watched_at\nDark,1,1,2026-12-01"), null, null, "2026-12-20");
  expect([show.status, isCaughtUp(show), isCaughtUp({ ...show, episodes: [] }), isCaughtUp({ ...show, runs: [] })]).toEqual(["active", true, false, false]);
});

it("a country written in the file fills the book, and wins over a guess", () => {
  const past = only("s.csv", "Title,Author,Country\nDuna,Frank Herbert,us");
  expect(bringIn(past, null, null, NOW).country).toBe("US");
  expect(bringIn(past, null, { ...bringIn(past, null, null, NOW), country: "AL" }, NOW).country).toBe("US");
  const silent = only("s.csv", "Title,Author,Country\nDuna,Frank Herbert,");
  expect(bringIn(silent, null, { ...bringIn(past, null, null, NOW), country: "AL" }, NOW).country).toBe("AL");
});

it("a cover written in the file is used, when it is an address", () => {
  const read = (cover: string) => bringIn(only("s.csv", `Title,Author,Cover\nDuna,Frank Herbert,${cover}`), null, null, NOW).coverUrl;
  expect([read("https://shop/duna.jpg"), read("duna.jpg")]).toEqual(["https://shop/duna.jpg", null]);
});
