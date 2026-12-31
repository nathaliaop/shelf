// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emptyLibrary, makeItem } from "@/domain/factory";
import { CATEGORIES } from "@/domain/kinds";
import { toggleEpisode } from "@/domain/mutations";
import { setLocale } from "@/i18n";
import { saveFile, setFileSaver } from "@/services/files";
import { fetchSteamAchievements, fetchSteamLibrary, steamItem } from "@/services/imports/steam";
import { applyDetails, fetchDetails, hitToItem, isSameTitle, searchTitles } from "@/services/search";
import { rank, searchEverywhere, withoutTwins, type Found } from "@/services/search/everywhere";
import type { SearchHit } from "@/services/search/types";
import { connectCloud, signInWithGoogle, signOut, useAuth } from "@/services/sync/auth";
import { useSync } from "@/services/sync/engine";
import { emptyRows } from "@/services/sync/rows";
import { searchCatalog } from "@/data/catalog";
import { useShelf } from "@/store/shelfStore";

vi.hoisted(() => void (process.env.NEXT_PUBLIC_ACCOUNTS = "on"));
/** shelf's own server, holding an empty account. `email` is who is signed in there. */
function fakeServer(email: string | null) {
  const server = { email, down: false, version: 0, saved: [] as string[] };
  vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
    if (server.down) throw new Error("offline");
    if (path.endsWith("/get-session")) return Response.json(server.email && { user: { email: server.email } });
    if (path.endsWith("/sign-out")) return ((server.email = null), Response.json({ success: true }));
    if (path.endsWith("/reports")) return Response.json({ reports: [], more: false });
    if (path.includes("all=1")) return Response.json({ version: String(server.version), rows: emptyRows(), more: [] });
    if (path.includes("table=")) return Response.json({ rows: [], more: false });
    if (path === "/api/diary" && init?.method === "POST") {
      server.version++;
      server.saved.push(...JSON.parse(String(init.body)).changes.map((c: { table: string }) => c.table));
    }
    return path === "/api/diary" ? Response.json({ version: String(server.version) }) : Response.json({}, { status: 404 });
  });
  return server;
}

beforeEach(() => useShelf.setState({ library: emptyLibrary(), demo: false, welcomed: true }));
afterEach(() => {
  localStorage.clear();
  setLocale("en");
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("the account", () => {
  const state = () => [useAuth.getState().email, useSync.getState().state];
  it("is followed in and out, and the diary stays here", async () => {
    vi.useFakeTimers();
    const server = fakeServer("ana@test");
    useShelf.setState({ library: { ...emptyLibrary(), items: [makeItem({ kind: "game", title: "Celeste" })] } });
    const stop = connectCloud();
    await vi.advanceTimersByTimeAsync(50);
    expect(state()).toEqual(["ana@test", "saved"]);
    expect(server.saved).toContain("media_items");
    server.down = true;
    await expect(signOut()).rejects.toThrow("offline");
    expect(state()[0]).toBe("ana@test");
    server.down = false;
    await signOut();
    expect(state()).toEqual([null, "off"]);
    expect(useShelf.getState().library.items).toHaveLength(1);
    stop();
  });
  it("is remembered without internet, and looked up again once it is back", async () => {
    vi.useFakeTimers();
    const server = fakeServer("ana@test");
    connectCloud()();
    await vi.advanceTimersByTimeAsync(50);
    localStorage.setItem("shelf:account", "ana@test");
    server.down = true;
    const stop = connectCloud();
    await vi.advanceTimersByTimeAsync(50);
    expect(state()).toEqual(["ana@test", "error"]);
    server.down = false;
    server.email = null;
    window.dispatchEvent(new Event("online"));
    await vi.advanceTimersByTimeAsync(50);
    expect(state()).toEqual([null, "off"]);
    stop();
  });
  it("says why signing in did not work", async () => {
    const server = fakeServer(null);
    await expect(signInWithGoogle()).rejects.toThrow("not set up");
    server.down = true;
    await expect(signInWithGoogle()).rejects.toThrow("offline");
  });
});

describe("search, from the browser", () => {
  const hit = { source: "tmdb", externalId: "7", kind: "tv", title: "Ruptura", subtitle: "Severance", creator: "", year: 2022, coverUrl: null } as const;
  it("sends the language along", async () => {
    const asked: [string, RequestInit][] = [];
    vi.stubGlobal("fetch", async (path: string, init: RequestInit) => (asked.push([path, init]), Response.json({ hits: [hit] })));
    setLocale("pt");
    expect(await searchTitles("ruptura", "tv")).toEqual([hit]);
    expect(asked[0]?.[0]).toContain("lang=pt");
  });
  it("adds new episodes to a show without losing yours, and reopens it", async () => {
    const show = { ...hitToItem(hit), status: "finished" as const, episodes: [{ id: "s1e1", season: 1, number: 1, title: "Mine", mins: 50, airDate: null }] };
    vi.stubGlobal("fetch", async () => Response.json({ creator: "Dan Erickson", episodes: [{ id: "s1e1", season: 1, number: 1, title: "Fresh", mins: 0, airDate: null }, { id: "s1e2", season: 1, number: 2, title: "Two", mins: 45, airDate: null }] }));
    const details = await fetchDetails(show);
    const updated = applyDetails(details!)(show);
    expect(updated).toMatchObject({ creator: "Dan Erickson", status: "active" });
    expect(updated.episodes.map((e) => [e.title, e.mins])).toEqual([["Fresh", 50], ["Two", 45]]);
    const seen = toggleEpisode("s1e1", "2025-05-01")({ ...show, status: "active" });
    const back = toggleEpisode("s1e2", "2026-05-01")(applyDetails(details!)(seen));
    expect([back.runs.length, back.runs[0]?.watched.length, back.status]).toEqual([1, 2, "finished"]);
    expect(await fetchDetails(makeItem({ kind: "tv", title: "By hand" }))).toBeNull();
  });
  it("has something offline for every category", async () => {
    for (const category of CATEGORIES) expect(searchCatalog("", category).length, category).toBeGreaterThan(0);
    expect((await searchTitles("japanese", "courses"))[0]?.title).toBe("Japanese N4 Grammar");
  });
});

describe("Steam and files, from the browser", () => {
  it("reads the library and its achievements", async () => {
    const game = { appId: "9", name: "Celeste", playtimeMins: 60, deckMins: 0, lastPlayed: 1_760_000_000 };
    vi.stubGlobal("fetch", async (path: string) => Response.json(path.includes("achievements") ? { achievements: [] } : { games: [game] }));
    expect(await fetchSteamLibrary("76561190000000000")).toEqual([game]);
    expect(await fetchSteamAchievements("76561190000000000", "9")).toEqual([]);
    expect(steamItem(game, "2026-06-06")).toMatchObject({ kind: "game", platform: "Steam", source: "steam", externalId: "9" });
  });
  it("saves files whichever way the host allows", async () => {
    const saver = vi.fn(async () => undefined);
    setFileSaver(saver);
    await saveFile("a.json", "{}");
    expect(saver).toHaveBeenCalledWith("a.json", "{}");
  });
});

describe("one search over every catalogue", () => {
  const hit = (patch: Partial<SearchHit>): SearchHit => ({ source: "tmdb", externalId: "1", kind: "movie", title: "Dune", subtitle: "", creator: "", year: 2021, coverUrl: null, ...patch });
  it("puts the very title first, then the kind you were looking at", () => {
    const books = [hit({ kind: "book_fiction", title: "Dune Messiah" }), hit({ kind: "book_fiction" })];
    const movies = [hit({}), hit({ title: "Sand and Dune" })];
    expect(rank([books, movies], "dune", "movies").map((h) => [h.kind, h.title])).toEqual([
      ["movie", "Dune"],
      ["book_fiction", "Dune"],
      ["book_fiction", "Dune Messiah"],
      ["movie", "Sand and Dune"],
    ]);
  });
  it("takes what comes before a colon for the whole name", () => {
    const shows = [hit({ kind: "tv", title: "Metaphor" }), hit({ kind: "tv", title: "Metaphor Lane" })];
    const games = [hit({ source: "rawg", kind: "game", title: "Metaphor: ReFantazio" })];
    expect(rank([shows, games], "metaphor", "tv").map((h) => h.title)).toEqual(["Metaphor", "Metaphor: ReFantazio", "Metaphor Lane"]);
    const namesakes = [2001, 2002, 2003].map((year) => hit({ kind: "tv", title: "Metaphor", year }));
    expect(rank([namesakes, games], "metaphor", "tv").map((h) => h.kind)).toEqual(["tv", "game", "tv", "tv"]);
    // The one everybody means comes before its namesakes, wherever you search from.
    expect(rank([namesakes, [hit({ kind: "movie", title: "Metaphor" })], games.map((g) => ({ ...g, wellKnown: true }))], "metaphor", "tv").map((h) => h.kind)).toEqual(["game", "tv", "movie", "tv", "tv"]);
  });
  it("puts a game before the show TMDB made of it, but not before a show some small game is named after", () => {
    const show = hit({ kind: "tv", title: "Metaphor: ReFantazio", year: 2024 });
    const game = hit({ source: "rawg", kind: "game", title: "Metaphor: ReFantazio", year: 2024, wellKnown: true });
    const other = hit({ kind: "tv", title: "Metaphor", year: 2020 });
    expect(withoutTwins([show, other, game])).toEqual([other, game, show]);
    expect(withoutTwins([show, { ...game, wellKnown: false }])[0]).toBe(show);
    expect(withoutTwins([show, { ...game, year: 2010 }])[0]).toBe(show);
  });
  it("shows an anime once, from AniList", () => {
    const tmdb = hit({ kind: "tv", title: "Frieren", subtitle: "葬送のフリーレン", year: 2023 });
    const anilist = hit({ source: "anilist", kind: "anime_tv", title: "葬送のフリーレン", year: 2023 });
    expect(withoutTwins([tmdb, anilist, hit({})])).toEqual([anilist, hit({})]);
    expect(withoutTwins([{ ...tmdb, year: 2030 }, anilist])).toHaveLength(2);
  });
  it("knows what you have already, wherever it came from", () => {
    const dune = hitToItem(hit({}));
    expect(isSameTitle({ ...dune, source: "manual", externalId: null, year: null, title: "dune" }, dune)).toBe(true);
    expect(isSameTitle({ ...dune, externalId: "2" }, dune)).toBe(false);
    expect(isSameTitle({ ...dune, source: "manual", externalId: null, year: 1984 }, dune)).toBe(false);
    expect(isSameTitle({ ...dune, kind: "book_fiction" }, dune)).toBe(false);
  });
  it("keeps what it found when one of them is away, and says so once", async () => {
    setLocale("en");
    vi.stubGlobal("fetch", async (path: string) =>
      path.includes("category=games") ? Response.json({ hits: [hit({ source: "rawg", kind: "game" })] }) : path.includes("anilist") || /manga|anime/.test(path) ? Response.json({ error: "unavailable", service: "AniList" }, { status: 502 }) : Response.json({ hits: [] }),
    );
    const seen: Found[] = [];
    await searchEverywhere("dune", "books", new AbortController().signal, (f) => seen.push(f));
    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatchObject({ done: true, hits: [{ kind: "game" }] });
    expect(seen[0]?.problems).toHaveLength(1);
  });
});
