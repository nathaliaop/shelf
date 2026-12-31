import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as audiobook } from "@/app/api/audiobook/route";
import { GET as countries } from "@/app/api/countries/route";
import { GET as coming } from "@/app/api/coming/route";
import { GET as covers } from "@/app/api/covers/route";
import { GET as isbnCovers } from "@/app/api/covers/isbn/route";
import { isbn10 } from "@/server/providers/isbnCover";
import { GET as about } from "@/app/api/about/route";
import { GET as aboutBook } from "@/app/api/about/book/route";
import { GET as aboutScreen } from "@/app/api/about/screen/route";
import { GET as deck } from "@/app/api/deck/route";
import { GET as details } from "@/app/api/details/route";
import { GET as search } from "@/app/api/search/route";
import { GET as achievements } from "@/app/api/steam/achievements/route";
import { GET as steam } from "@/app/api/steam/route";
import { toReport, wireBookSchema } from "@/server/reader";
import { ACCOUNT_KEYS } from "@/services/sync/accountKeys";
import { UNDATED } from "@/domain/progress";

/** Real routes and providers; only the far end of the wire is made up. */
type Answers = Record<string, unknown>;
let asked: URL[] = [];
function wire(answers: Answers, status = 200): void {
  asked = [];
  vi.stubGlobal("fetch", async (input: string | URL) => {
    const url = new URL(input);
    asked.push(url);
    const key = Object.keys(answers).find((k) => url.href.includes(k));
    return key ? Response.json(answers[key], { status }) : Response.json({}, { status: 404 });
  });
}
const call = async (handler: (r: Request) => Promise<Response>, query: string): Promise<{ status: number; body: any }> => {
  const response = await handler(new Request(`http://shelf.test/api?${query}`));
  return { status: response.status, body: await response.json() };
};

beforeEach(() => {
  for (const name of ACCOUNT_KEYS) vi.stubEnv(name, "");
  vi.stubEnv("TMDB_API_KEY", "k");
  vi.stubEnv("RAWG_API_KEY", "k");
  vi.stubEnv("STEAM_API_KEY", "secret");
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("search", () => {
  it("asks TMDB in the reader's language", async () => {
    wire({ "/search/tv": { results: [{ id: 7, name: "Ruptura", original_name: "Severance", first_air_date: "2022-02-18", poster_path: "/x.jpg" }] } });
    const { body } = await call(search, "q=ruptura&category=tv&lang=pt");
    expect(asked[0]?.searchParams.get("language")).toBe("pt-BR");
    expect(body.hits).toMatchObject([{ source: "tmdb", externalId: "7", kind: "tv", title: "Ruptura", subtitle: "Severance", year: 2022 }]);
  });
  it("finds games on RAWG", async () => {
    wire({ "api.rawg.io": { results: [{ id: 1, name: "Celeste", released: "2018-01-25", background_image: null }] } });
    expect((await call(search, "q=celeste&category=games")).body.hits[0]).toMatchObject({ kind: "game", title: "Celeste", year: 2018 });
  });
  it("finds books on Open Library", async () => {
    wire({ "openlibrary.org": { docs: [{ key: "/works/OL1W", title: "Kindred", author_name: ["Octavia E. Butler"], first_publish_year: 1979, number_of_pages_median: 264 }] } });
    expect((await call(search, "q=kindred&category=books")).body.hits[0]).toMatchObject({ title: "Kindred", creator: "Octavia E. Butler", year: 1979, totalUnits: 264 });
  });
  it("finds manga and anime on AniList, original title first", async () => {
    const media = { id: 5, title: { native: "葬送のフリーレン", english: "Frieren", romaji: null }, format: "TV", startDate: { year: 2023 }, duration: 24, chapters: 140, volumes: 14, studios: { nodes: [{ name: "Madhouse" }] }, staff: { nodes: [{ name: { full: "Kanehito Yamada" } }] } };
    wire({ anilist: { data: { Page: { media: [media] } } } });
    expect((await call(search, "q=frieren&category=anime")).body.hits[0]).toMatchObject({ kind: "anime_tv", title: "葬送のフリーレン", subtitle: "Frieren", creator: "Madhouse", minsPerUnit: 24 });
    expect((await call(search, "q=frieren&category=manga")).body.hits[0]).toMatchObject({ kind: "manga", creator: "Kanehito Yamada", totalUnits: 140, totalVolumes: 14 });
  });
  it.each([
    ["needs_key", 503, "q=x&category=tv", () => vi.stubEnv("TMDB_API_KEY", "")],
    ["bad_request", 400, "category=tv", () => undefined],
    ["bad_request", 400, "q=x&category=tv&lang=xx", () => undefined],
    ["slow_down", 429, "q=x&category=tv", () => wire({ themoviedb: {} }, 429)],
    ["unavailable", 502, "q=x&category=tv", () => wire({ themoviedb: {} }, 500)],
    ["unavailable", 502, "q=x&category=tv", () => vi.stubGlobal("fetch", () => Promise.reject(new Error("down")))],
    ["unexpected", 502, "q=x&category=tv", () => wire({ themoviedb: { nope: 1 } })],
  ])("answers %s (%i) for %s", async (error, status, query, arrange) => {
    arrange();
    expect(await call(search, query)).toMatchObject({ status, body: { error } });
  });
});

describe("details", () => {
  it("gathers every season, and marks what has no date", async () => {
    wire({
      append_to_response: { "season/1": { season_number: 1, episodes: [{ episode_number: 1, name: "Piloto", runtime: 50, air_date: "2022-01-01" }, { episode_number: 2, name: "", runtime: null, air_date: null }] } },
      "/tv/7": { created_by: [{ name: "Dan Erickson" }], episode_run_time: [45], seasons: [{ season_number: 0 }, { season_number: 1 }] },
    });
    const { body } = await call(details, "source=tmdb&id=7&kind=tv&lang=pt");
    expect(body.creator).toBe("Dan Erickson");
    expect(body.episodes).toEqual([
      { id: "s1e1", season: 1, number: 1, title: "Piloto", mins: 50, airDate: "2022-01-01" },
      { id: "s1e2", season: 1, number: 2, title: "", mins: 45, airDate: UNDATED },
    ]);
  });
  it("finds a film's director and length", async () => {
    wire({ "/movie/9": { origin_country: ["JP", "DE"], runtime: 123, credits: { crew: [{ job: "Director", name: "Wim Wenders" }, { job: "Editor", name: "X" }] } } });
    expect((await call(details, "source=tmdb&id=9&kind=movie")).body).toEqual({ creator: "Wim Wenders", country: "JP", releaseDate: null, minsPerUnit: 123, episodes: [] });
  });
  it("works out when each anime episode airs from the next one", async () => {
    wire({ anilist: { data: { Media: { episodes: 3, duration: 24, format: "TV", nextAiringEpisode: { airingAt: Date.UTC(2026, 0, 10, 12) / 1000, episode: 2 } } } } });
    const { body } = await call(details, "source=anilist&id=5&kind=anime_tv");
    expect(body.episodes.map((e: { airDate: string | null }) => e.airDate)).toEqual([null, "2026-01-10", "2026-01-17"]);
  });
  it("finds a book's country through its author, and lives without it", async () => {
    const work = { "/works/OL1W": { authors: [{ author: { key: "/authors/OL9A" } }] } };
    const from = (code: string, start?: string, to?: string) => ({ key: { value: "OL9A" }, who: { value: "Q1" }, code: { value: code }, ...(start && { from: { value: start } }), ...(to && { to: { value: to } }) });
    wire({ ...work, wikidata: { results: { bindings: [from("JP", "1954", "1983"), from("GB", "1983")] } } });
    expect((await call(details, "source=openlibrary&id=/works/OL1W&kind=book_fiction")).body).toEqual({ country: "GB", episodes: [] });
    expect(asked[1]?.searchParams.get("query")).toContain('"OL9A"');
    wire(work);
    expect((await call(details, "source=openlibrary&id=/works/OL1W&kind=book_fiction")).body).toEqual({ country: null, episodes: [] });
    expect((await call(details, "source=openlibrary&id=7&kind=book_fiction")).status).toBe(400);
  });
  it("offers one cover for each edition, in your language and special ones first", async () => {
    const edition = (cover: number, language: string, publish_date: string, edition_name?: string) => ({ covers: [-1, cover], languages: [{ key: `/languages/${language}` }], publish_date, edition_name });
    wire({ "/works/OL1W/editions": { entries: [edition(1, "ger", "2008"), edition(2, "eng", "April 1, 2007"), edition(3, "eng", "2017", "Illustrated Tenth Anniversary Edition"), edition(4, "por", "Feb 03, 2019"), edition(4, "por", "2020"), {}] } });
    const { body } = await call(covers, "id=/works/OL1W&lang=pt");
    expect(body.covers.map((c: { url: string }) => c.url.match(/(\d+)-L/)?.[1])).toEqual(["4", "3", "2", "1"]);
    expect(body.covers[1]).toMatchObject({ edition: "Illustrated Tenth Anniversary Edition", year: 2017 });
    expect((await call(covers, "id=/authors/OL1A")).status).toBe(400);
  });
  it("finds the cover of one exact edition, and takes the shop's empty dot for no cover", async () => {
    const picture = (size: number) => new Response(new Uint8Array(size), { headers: { "content-type": "image/jpeg" } });
    const sizes: Record<string, number> = { "/P/850109104X.": 5000, "/P/0465050654.": 43, "/P/B00AAAAAAA.": 5000, "/isbn/9780465050659-L": 5000, "/P/0000000000.": 43 };
    vi.stubGlobal("fetch", async (url: string) => {
      const size = sizes[Object.keys(sizes).find((k) => url.includes(k)) ?? ""];
      return size ? picture(size) : new Response("", { status: 404 });
    });
    expect((await call(isbnCovers, "isbn=850109104x")).body.url).toContain("/P/850109104X.01.");
    expect((await call(isbnCovers, "isbn=9780465050659")).body.url).toBe("https://covers.openlibrary.org/b/isbn/9780465050659-L.jpg");
    expect((await call(isbnCovers, "isbn=0000000000")).body.url).toBeNull();
    expect((await call(isbnCovers, "isbn=B00AAAAAAA")).body.url).toContain("/P/B00AAAAAAA.");
    expect((await call(isbnCovers, "isbn=12")).status).toBe(400);
    expect([isbn10("9780465050659"), isbn10("9791234567896")]).toEqual(["0465050654", null]);
  });
  it("tells what a movie or an episode is about, in English where nobody translated it", async () => {
    vi.stubGlobal("fetch", async (input: URL) => {
      const english = input.searchParams.get("language") === "en-US";
      if (input.pathname.endsWith("/movie/5")) return Response.json({ overview: "Uma história." });
      return Response.json({ episodes: [{ episode_number: 1, overview: english ? "One" : "Um" }, { episode_number: 2, overview: english ? "Two" : "" }] });
    });
    expect((await call(aboutScreen, "id=5&lang=pt")).body).toEqual({ about: "Uma história.", episodes: {} });
    expect((await call(aboutScreen, "id=7&season=2&lang=pt")).body.episodes).toEqual({ 1: "Um", 2: "Two" });
    expect((await call(aboutScreen, "id=x&lang=pt")).status).toBe(400);
  });
  it("finds where games were made, by Steam id or by title, and does not guess between two", async () => {
    const row = (key: string, made?: string, studio?: string) => ({ key: { value: key }, ...(made && { made: { value: made } }), ...(studio && { studio: { value: studio } }) });
    wire({ wikidata: { results: { bindings: [row("7", "PL"), row("Tunic", "CA"), row("Zelda", undefined, "JP"), row("Prey", "US"), row("Prey", "FR"), row("Odd")] } } });
    const { body } = await call(countries, new URLSearchParams({ steam: "7", titles: 'Tunic\nSay "x"' }).toString());
    expect(body.steam["7"]).toBe("PL");
    expect(body.titles).toEqual({ "7": "PL", Tunic: "CA", Zelda: "JP" });
    expect(asked[0]?.searchParams.get("query")).toContain('"7"');
    expect(asked[1]?.searchParams.get("query")).toContain('"Say \\"x\\""@mul');
    expect((await call(countries, "steam=7;drop")).status).toBe(400);
  });
  it("finds where authors are from by name, by birthplace when their country is gone, and not between two people", async () => {
    const row = (key: string, who: string, code?: string, born?: string, pages?: string) => ({ key: { value: key }, ...(pages && { pages: { value: pages } }), who: { value: who }, ...(code && { code: { value: code } }), ...(born && { born: { value: born } }) });
    wire({ wikidata: { results: { bindings: [row("Clarice Lispector", "1", "BR", "UA"), row("Lewis Carroll", "2", undefined, "GB"), row("Michael Grant", "3", "US"), row("Michael Grant", "4", "GB"), row("Stephen King", "5", "GB", undefined, "2"), row("Stephen King", "6", "US", undefined, "150")] } } });
    const { body } = await call(countries, new URLSearchParams({ authors: "Clarice Lispector\nLewis Carroll\nMichael Grant" }).toString());
    expect(body).toMatchObject({ steam: {}, titles: {}, authors: { "Clarice Lispector": "BR", "Lewis Carroll": "GB", "Stephen King": "US" }, movies: {} });
    expect(body.authors).not.toHaveProperty("Michael Grant");
  });
  it("gives a co-production to who made most of it, or to the director's country", async () => {
    const from = (...all: string[]) => all.map((origin_country) => ({ origin_country }));
    const director = { results: { bindings: [{ key: { value: "2" }, who: { value: "Q1" }, code: { value: "IE" } }] } };
    wire({
      "/movie/1": { origin_country: ["AU", "US"], production_companies: from("US", "AU", "US") },
      "/movie/2": { origin_country: ["BE", "DK", "IE"], production_companies: from("IE", "BE", "DK") },
      "/movie/3": { origin_country: ["GB"], production_companies: from("US") },
      wikidata: director,
    });
    const { body } = await call(countries, "movies=1,2,3");
    expect(body.movies).toEqual({ "1": { was: "AU", is: "US" }, "2": { was: "BE", is: "IE" } });
  });
  it("says how a game runs on a Steam Deck, finding its Steam page by name", async () => {
    const store = { items: [{ id: 2, name: "Hades II Original Soundtrack", type: "app" }, { id: 7, name: "Hades™ II", type: "app" }] };
    wire({ storesearch: store, "nAppID=7": { results: { resolved_category: 2, resolved_items: [{ loc_token: "#SteamDeckVerified_TestResult_ControllerGlyphsDoNotMatchDeckDevice" }, { loc_token: "#SteamDeckVerified_TestResult_InterfaceTextIsNotLegible" }, { loc_token: "#SteamDeckVerified_TestResult_DefaultConfigurationIsPerformant" }] } }, "appids=7": { 7: { success: true, data: { platforms: { windows: true, mac: true } } } }, "summaries/7.json": { tier: "platinum" } });
    expect((await call(deck, "title=Hades II")).body).toEqual({ valve: "playable", players: "platinum", notes: ["smallText", "glyphs"], mac: true, app: "7" });
    wire({ "nAppID=9": { results: [] } });
    expect((await call(deck, "title=x&steam=9")).body).toEqual({ valve: null, players: null, notes: [], mac: null, app: "9" });
    expect(asked.some((u) => u.href.includes("storesearch"))).toBe(false);
    wire({ storesearch: { items: [{ id: 5, name: "Tunic - Soundtrack", type: "app" }, { id: 6, name: "Tunic - Final Cut", type: "app" }] }, "nAppID=6": { results: { resolved_category: 2 } } });
    expect((await call(deck, "title=Tunic")).body.valve).toBe("playable");
    wire({ storesearch: { items: [] } });
    expect((await call(deck, "title=Bloodborne")).body).toMatchObject({ valve: null, app: null });
    wire({});
    expect((await call(deck, "title=x&steam=9")).status).toBe(502);
  });
  it("says what a game is about in your language, found by name when it has no Steam id", async () => {
    const info = { response: { store_items: [{ basic_info: { short_description: " Suba a montanha. " } }] } };
    wire({ storesearch: { items: [{ id: 504230, name: "Celeste", type: "app" }] }, GetItems: info });
    expect((await call(about, "title=Celeste&lang=pt")).body).toEqual({ about: "Suba a montanha." });
    expect(asked.at(-1)?.searchParams.get("input_json")).toMatch(/504230.*brazilian/);
    wire({ storesearch: { items: [] } });
    // RAWG said nothing at all: not kept as "no story".
    expect((await call(about, "title=Bloodborne&lang=en")).status).toBe(502);
    expect((await call(about, "title=x&lang=fr")).status).toBe(400);
  });
  it("finds the story of a translated book by the name of its edition, on the first page that has one", async () => {
    const docs = [
      { key: "/works/OL1W", title: "The Hobbit", author_name: ["J.R.R. Tolkien"], editions: { docs: [{ title: "O Hobbit" }] } },
      { key: "/works/OL2W", title: "O Hobbit", author_name: ["J.R.R. Tolkien"] },
      { key: "/works/OL3W", title: "O Hobbit em quadrinhos", author_name: ["J.R.R. Tolkien"] },
    ];
    wire({ "search.json": { docs }, OL1W: {}, OL2W: { description: "Um hobbit sai de casa." }, OL3W: { description: "Outra coisa." } });
    expect((await call(aboutBook, "title=O Hobbit: ou lá e de volta&author=J.R.R. Tolkien")).body).toEqual({ about: "Um hobbit sai de casa." });
    wire({ "search.json": { docs: docs.slice(2) }, OL3W: { description: "Outra coisa." } });
    expect((await call(aboutBook, "title=O Hobbit&author=J.R.R. Tolkien")).body).toEqual({ about: "" });
  });
  it("finds an audiobook's length, only of the same book read whole", async () => {
    const product = (title: string, mins: number, author = "Andy Weir", format_type = "unabridged") => ({ title, runtime_length_min: mins, format_type, authors: [{ name: author }] });
    wire({ "audible.com/": { products: [product("Project Hail Mary Summary", 30), product("Project Hail Mary", 200, "Andy Weir", "abridged"), product("Project Hail Mary", 25, "Someone Else"), product("Project Hail Mary: A Novel", 970)] } });
    expect((await call(audiobook, "title=Project Hail Mary&author=Andy Weir")).body).toEqual({ mins: 970 });
    wire({ "audible.com/": { products: [] }, "audible.com.br/": { products: [product("Torto arado", 549, "Itamar Vieira Junior")] } });
    expect((await call(audiobook, "title=Torto Arado&author=Itamar Vieira Junior")).body).toEqual({ mins: 549 });
    wire({ audible: { products: [] } });
    expect((await call(audiobook, "title=Nothing")).body).toEqual({ mins: null });
  });
  it("says when AniList dropped a title", async () => {
    wire({ anilist: { data: { Media: null } } });
    expect(await call(details, "source=anilist&id=1&kind=anime_tv")).toMatchObject({ status: 404, body: { error: "not_listed", service: "AniList" } });
  });
});

describe("Steam", () => {
  const ID = "76561190000000000";
  it("lists the library", async () => {
    wire({ GetOwnedGames: { response: { games: [{ appid: 504230, name: "Celeste", playtime_forever: 400, playtime_deck_forever: 300, rtime_last_played: 0 }] } } });
    expect((await call(steam, `steamId=${ID}`)).body).toEqual({ games: [{ appId: "504230", name: "Celeste", playtimeMins: 400, deckMins: 300, lastPlayed: null }] });
  });
  it("leaves out programs, which Steam sells next to its games", async () => {
    const played = (appid: number, name: string) => ({ appid, name, playtime_forever: 60 });
    wire({
      GetOwnedGames: { response: { games: [played(224760, "FEZ"), played(431960, "Wallpaper Engine")] } },
      IStoreBrowseService: { response: { store_items: [{ appid: 224760, type: 0 }, { appid: 431960, type: 6 }] } },
    });
    expect((await call(steam, `steamId=${ID}`)).body.games.map((g: { name: string }) => g.name)).toEqual(["FEZ"]);
  });
  it("takes each game's picture from where the store keeps it", async () => {
    const at = (appid: number, assets: object) => ({ appid, assets: { asset_url_format: `steam/apps/${appid}/\${FILENAME}?t=1`, header: "header.jpg", ...assets } });
    wire({
      GetOwnedGames: { response: { games: [1, 2, 3].map((appid) => ({ appid, name: "x", playtime_forever: 60 })) } },
      IStoreBrowseService: { response: { store_items: [at(1, { library_capsule: "portrait.png" }), at(2, {})] } },
    });
    const base = "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps";
    expect((await call(steam, `steamId=${ID}`)).body.games.map((g: { cover?: string }) => g.cover)).toEqual([`${base}/1/portrait.png`, `${base}/2/header.jpg`, undefined]);
  });
  it("explains a private library, and never repeats the key", async () => {
    wire({ GetOwnedGames: { response: {} } });
    const answer = await call(steam, `steamId=${ID}`);
    expect(answer).toMatchObject({ status: 403, body: { error: "steam_private" } });
    expect(JSON.stringify(answer)).not.toContain("secret");
  });
  it("joins names, unlocks and rarity, in the reader's language", async () => {
    wire({
      GetSchemaForGame: { game: { availableGameStats: { achievements: [{ name: "A", displayName: "Uau" }, { name: "B", displayName: "Adeus" }] } } },
      GetPlayerAchievements: { playerstats: { achievements: [{ apiname: "A", achieved: 1, unlocktime: 1_760_000_000 }] } },
      GetGlobalAchievementPercentages: { achievementpercentages: { achievements: [{ name: "A", percent: "4.2" }] } },
    });
    const { body } = await call(achievements, `steamId=${ID}&appId=504230&lang=pt`);
    expect(asked[0]?.searchParams.get("l")).toBe("brazilian");
    expect(body.achievements).toMatchObject([
      { id: "A", name: "Uau", unlocked: true, rarity: 4.2 },
      { id: "B", unlocked: false, unlockedAt: null, rarity: null },
    ]);
  });
});

describe("books from the e-reader", () => {
  const book = {
    book_id: "abc",
    title: "Kindred",
    author: "Octavia E. Butler",
    status: "reading",
    percent_finished: 0.351,
    pages: 264,
    reading_time_seconds: 5400,
    started_at: "2026-12-01 21:00:00",
    updated_at: "2026-12-06T19:00:00Z",
    highlights: [
      { text: "Keep me", note: "why", page: 12, datetime: "2026-12-06 18:00:00", drawer: "lighten" },
      { text: "word", page: 13, datetime: "2026-12-06 18:01:00", drawer: "underscore" },
      { text: "Look me up", page: "xiv", datetime: "2026-12-06 18:01:00", drawer: "invert" },
    ],
  };
  it("come without the words meant for nook", () => {
    const report = toReport(wireBookSchema.parse(book));
    expect(report).toMatchObject({ bookId: "abc", state: "active", percent: 35, timeMins: 90, startedAt: "2026-12-01", kind: "book_fiction" });
    expect(report.highlights).toMatchObject([
      { id: "20261206180000", text: "Keep me", note: "why", page: "12", at: "2026-12-06", kind: "quote" },
      { text: "Look me up", page: "xiv", kind: "lookup" },
    ]);
  });
  it("have the same stamp until something about them changes", () => {
    const stamp = (patch: object) => toReport(wireBookSchema.parse({ ...book, ...patch })).stamp;
    expect(stamp({ updated_at: "2026-12-07T19:00:00Z" })).toBe(stamp({}));
    expect(stamp({ percent_finished: 0.4 })).not.toBe(stamp({}));
  });
  it("survive an older plugin, odd values and a book read to the end", () => {
    const read = (patch: object) => toReport(wireBookSchema.parse({ book_id: "x", title: "T", ...patch }));
    expect(read({ highlights: {} }).highlights).toEqual([]);
    expect(read({})).toMatchObject({ state: "active", percent: null, highlights: [] });
    expect(read({ percent_finished: 1, status: "reading" }).state).toBe("finished");
    expect(read({ started_at: "soon", pages: -3, year: "MMXX", category: "informational" })).toMatchObject({ startedAt: null, pages: null, year: null, kind: "book_growth" });
  });
});

it("dates a movie for the theaters of your country", async () => {
  const release = (iso: string, type: number, date: string) => ({ iso_3166_1: iso, release_dates: [{ type, release_date: `${date}T00:00:00.000Z` }] });
  wire({ "/movie/9": { release_date: "2027-03-05", release_dates: { results: [release("BR", 3, "2027-02-25"), release("FR", 4, "2027-08-01")] } } });
  const on = async (country: string) => (await call(details, `source=tmdb&id=9&kind=movie&country=${country}`)).body.releaseDate;
  expect([await on("BR"), await on("FR"), await on("")]).toEqual(["2027-02-25", "2027-03-05", "2027-03-05"]);
});

describe("finding by another catalogue's number", () => {
  it("asks TMDB by TheTVDB's number, and knows anime when it sees it", async () => {
    const asked: URL[] = [];
    vi.stubGlobal("fetch", async (input: string | URL) => {
      asked.push(new URL(input));
      return Response.json({ tv_results: [{ id: 5, name: "Frieren", original_name: "葬送のフリーレン", original_language: "ja", genre_ids: [16], first_air_date: "2023-09-29" }] });
    });
    const { GET } = await import("@/app/api/find/route");
    const { body } = await call(GET, "by=tvdb&id=424536&kind=tv&lang=pt");
    expect(asked[0]!.pathname).toBe("/3/find/424536");
    expect(asked[0]!.searchParams.get("external_source")).toBe("tvdb_id");
    expect(body.hits).toMatchObject([{ kind: "anime_tv", externalId: "5", title: "Frieren", year: 2023 }]);
    expect((await call(GET, "by=tvdb&id=../x&kind=tv")).status).toBe(400);
  });
});

describe("what is ready", () => {
  it("names what is missing or refused, and never a key", async () => {
    vi.resetModules();
    vi.stubEnv("RAWG_API_KEY", "");
    vi.stubEnv("GOOGLE_CLIENT_ID", "abc.apps");
    vi.stubGlobal("fetch", async (input: string | URL) => new Response("{}", { status: String(input).includes("steam") ? 403 : 200 }));
    const { GET } = await import("@/app/api/status/route");
    const body = await (await GET()).json();
    expect(body).toMatchObject({ database: "missing", signIn: "missing DATABASE_URL, GOOGLE_CLIENT_SECRET, ADMIN_EMAILS, CRON_SECRET", moviesAndTv: "ok", games: "missing", steam: "the key was refused" });
    expect(JSON.stringify(body)).not.toContain("secret");
  });
});

describe("books in your language", () => {
  it("shows the name and cover of the edition that fits, and the other name underneath", async () => {
    const asked: URL[] = [];
    vi.stubGlobal("fetch", async (input: string | URL) => {
      asked.push(new URL(input));
      return Response.json({
        docs: [
          { key: "/works/OL1W", title: "The Name of the Wind", cover_i: 1, editions: { docs: [{ title: "O nome do vento", cover_i: 2 }] } },
          { key: "/works/OL2W", title: "Capitães da Areia", cover_i: 3, editions: { docs: [{ title: "Capitaes da areia" }] } },
        ],
      });
    });
    const { GET } = await import("@/app/api/search/route");
    const { body } = await call(GET, "q=o+nome+do+vento&category=books&lang=pt");
    expect(asked[0]!.searchParams.get("lang")).toBe("pt");
    expect(body.hits).toMatchObject([
      { title: "O nome do vento", subtitle: "The Name of the Wind", coverUrl: "https://covers.openlibrary.org/b/id/2-L.jpg" },
      { title: "Capitães da Areia", subtitle: "", coverUrl: "https://covers.openlibrary.org/b/id/3-L.jpg" },
    ]);
  });
});

it("the movies about to come out near you, the nearest first, without the ones that are out", async () => {
  const film = (id: number, release_date: string, more = {}) => ({ id, title: `Film ${id}`, release_date, poster_path: "/p.jpg", ...more });
  wire({ "/discover/movie": { results: [film(1, "2026-03-01"), film(2, "2026-02-01", { original_language: "ja", genre_ids: [16] }), film(3, "2026-01-10"), film(4, "2026-02-02", { poster_path: null })] } });
  const { body } = await call(coming, "country=BR&from=2026-01-15&lang=pt");
  expect(body.movies.map((m: any) => [m.hit.externalId, m.hit.kind, m.date])).toEqual([["2", "anime_movie", "2026-02-01"], ["1", "movie", "2026-03-01"]]);
  expect([asked[0]!.searchParams.get("region"), asked[0]!.searchParams.get("release_date.gte"), asked[0]!.searchParams.get("release_date.lte")]).toEqual(["BR", "2026-01-15", "2026-05-15"]);
});
