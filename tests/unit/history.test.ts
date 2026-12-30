import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { makeItem, makeRun } from "@/domain/factory";
import { bringIn, findOwn, type Found } from "@/services/imports/bringIn";
import { parseCsv } from "@/services/imports/csv";
import { parseHistory, toDay } from "@/services/imports/history";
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
