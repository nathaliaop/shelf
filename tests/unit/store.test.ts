// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { artifactRemote } from "@/artifact/artifactRemote";
import { emptyLibrary, makeItem } from "@/domain/factory";
import { toggleFavorite } from "@/domain/mutations";
import { makePlanItem } from "@/domain/plan";
import type { ReaderReport } from "@/domain/reader";
import type { Library } from "@/domain/types";
import { setLocale } from "@/i18n";
import { callApi } from "@/services/http";
import { startSync, useSync } from "@/services/sync/engine";
import type { Remote } from "@/services/sync/remote";
import { exportBackup, loadSaved, parseBackup, writeLast, writeSaved } from "@/store/persistence";
import { fromHash, makeRoute, SECTION_NAMES, tabsOf } from "@/store/routes";
import {
  addPlan, connectStorage, editItem, editSettings, eraseDiary, loadBackup, movePlan, putItems, removeItem, rollYear, speakSample, startDemo, useShelf } from "@/store/shelfStore";
import { useToast } from "@/store/toastStore";
import { closeDialog, connectHash, go, openArchive, openItem, setYear, openSide, useUi } from "@/store/uiStore";
import { z } from "zod";

const cupboard = vi.hoisted(() => ({ kept: new Map<string, string>(), works: false }));
vi.mock("@/store/bigStore", () => {
  const ask = async <T>(work: () => T): Promise<T> => {
    if (!cupboard.works) throw new Error("no IndexedDB");
    return work();
  };
  return { readBig: (k: string) => ask(() => cupboard.kept.get(k) ?? null), writeBig: (k: string, v: string) => ask(() => void cupboard.kept.set(k, v)) };
});
const opened = async (): Promise<() => void> => {
  useShelf.setState({ ready: false });
  const stop = connectStorage(false);
  await vi.waitFor(() => expect(useShelf.getState().ready).toBe(true));
  return stop;
};

const lib = (): Library => useShelf.getState().library;
const book = (title = "Kindred") => makeItem({ kind: "book_fiction", title });

beforeEach(() => {
  localStorage.clear();
  cupboard.kept.clear();
  cupboard.works = false;
  vi.useFakeTimers();
  useShelf.setState({ library: emptyLibrary(), demo: false, welcomed: true, ready: false });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  setLocale("en");
});

describe("the diary", () => {
  it("adds, edits and removes, without a popup for each", () => {
    const item = book();
    putItems([item]);
    editItem(item.id, toggleFavorite);
    expect(lib().items[0]?.favorite).toBe(true);
    addPlan(makePlanItem(item.id, 2026, "Q1"));
    removeItem(item.id);
    expect([lib().items.length, lib().plan.length, Object.keys(lib().tombstones).length]).toEqual([0, 0, 2]);
    expect(useToast.getState().toast).toBeNull();
  });
  it("plans a title once a year, and rolls it over", () => {
    const item = book();
    putItems([item]);
    const plan = makePlanItem(item.id, 2026, "Q1");
    addPlan(plan);
    addPlan(makePlanItem(item.id, 2026, "Q3"));
    expect(lib().plan).toHaveLength(1);
    expect(useToast.getState().toast?.message).toBe("Already in the 2026 plan");
    rollYear(2026, { [plan.id]: "Q1" });
    expect(lib().plan.map((p) => p.year)).toEqual([2026, 2027]);
    movePlan(item.id, lib().plan[1], { year: 2027, quarter: "Q3" });
    expect(lib().plan).toMatchObject([{ year: 2026 }, { year: 2027, quarter: "Q3", rolledFrom: 2026 }]);
    movePlan(item.id, lib().plan[1], null);
    expect(lib().plan).toMatchObject([{ year: 2026 }]);
  });
  it("erases itself in a way other devices will follow", () => {
    const item = book();
    putItems([item]);
    eraseDiary();
    expect(lib().items).toEqual([]);
    expect(lib().tombstones[item.id]).toBeTruthy();
  });
  it("comes back from a backup, even after being erased", () => {
    putItems([book()]);
    const copy = parseBackup(exportBackup(lib()));
    eraseDiary();
    loadBackup(copy);
    expect(lib().items[0]?.title).toBe("Kindred");
    expect(() => parseBackup("{")).toThrow("not a shelf backup");
    expect(() => parseBackup("{}")).toThrow("not a shelf backup");
  });
});

describe("the sample diary", () => {
  const note = (): string => lib().items.find((i) => i.title === "Celeste")?.runs.at(-1)?.notes ?? "";
  it("speaks the language on screen and back again", () => {
    startDemo();
    const before = structuredClone(lib());
    speakSample("pt");
    expect(note()).toBe("Só faltam 2 para os 100%!");
    speakSample("en");
    expect(lib()).toEqual(before);
  });
  it("never rewrites a real diary", () => {
    putItems([{ ...book(), missables: "Video" }]);
    speakSample("pt");
    expect(lib().items[0]?.missables).toBe("Video");
  });
});

describe("this device", () => {
  it("remembers the diary, its paper and its language", async () => {
    const stop = await opened();
    putItems([book()]);
    editSettings({ theme: "dark", language: "pt" });
    stop();
    useShelf.setState({ library: emptyLibrary() });
    (await opened())();
    expect(lib().items).toHaveLength(1);
    expect(lib().settings).toMatchObject({ theme: "dark", language: "pt" });
  });
  it("opens a diary saved before there were languages", async () => {
    const { language: _none, ...settings } = { ...lib().settings, theme: "light" as const };
    localStorage.setItem("shelf:v1", JSON.stringify({ library: { ...lib(), settings, items: [book()] }, demo: false, welcomed: true }));
    expect((await loadSaved()).saved?.library.settings).toMatchObject({ theme: "light", language: "auto" });
  });
  it("keeps a copy of a file it cannot read", async () => {
    localStorage.setItem("shelf:v1", "broken");
    expect((await loadSaved()).saved).toBeNull();
    expect(localStorage.getItem("shelf:v1:unreadable")).toBe("broken");
  });
  it("takes in what another tab saved", async () => {
    const stop = await opened();
    const other = { library: { ...lib(), items: [book("From the other tab")] }, demo: false, welcomed: true };
    window.dispatchEvent(new StorageEvent("storage", { key: "shelf:v1", newValue: JSON.stringify(other) }));
    expect(lib().items[0]?.title).toBe("From the other tab");
    stop();
  });
  it("reads PC and Xbox from older diaries as Other", async () => {
    const game = { ...book(), kind: "game", platform: "PC" };
    localStorage.setItem("shelf:v1", JSON.stringify({ library: { ...lib(), items: [game] }, demo: false, welcomed: true }));
    expect((await loadSaved()).saved?.library.items[0]?.platform).toBe("Other");
  });
  const savedWith = (...items: ReturnType<typeof book>[]) => ({ library: { ...emptyLibrary(), items }, demo: false, welcomed: true });
  const inSmall = (): string | null => localStorage.getItem("shelf:v1");
  it("moves the diary to the bigger place, and empties the old one only then", async () => {
    localStorage.setItem("shelf:v1", JSON.stringify(savedWith(book("From before"))));
    (await opened())();
    expect(inSmall()).toContain("From before");
    cupboard.works = true;
    const stop = await opened();
    await vi.waitFor(() => expect(inSmall()).toBeNull());
    expect(cupboard.kept.get("shelf:v1")).toContain("From before");
    stop();
    useShelf.setState({ library: emptyLibrary() });
    (await opened())();
    expect(lib().items).toHaveLength(1);
  });
  it("puts what was written while closing together with the rest", async () => {
    cupboard.works = true;
    const [first, last] = [book("First"), book("Last second")];
    await writeSaved(savedWith(first));
    writeLast(savedWith(first, last));
    expect((await loadSaved()).saved?.library.items.map((i) => i.title).sort()).toEqual(["First", "Last second"]);
  });
  it("never trades a diary for the sample, nor empties what it did not take in", async () => {
    cupboard.works = true;
    await writeSaved(savedWith(book("Mine")));
    localStorage.setItem("shelf:v1", JSON.stringify({ ...savedWith(book("Sample")), demo: true }));
    await writeSaved(savedWith(book("Mine")));
    expect(inSmall()).toContain("Sample");
    expect((await loadSaved()).saved).toMatchObject({ demo: false, library: { items: [{ title: "Mine" }] } });
  });
  it("does not write over a place it could not read", async () => {
    cupboard.works = true;
    await writeSaved(savedWith(book("Safe")));
    cupboard.works = false;
    await loadSaved();
    cupboard.works = true;
    await writeSaved(savedWith(book("Meanwhile")));
    expect(cupboard.kept.get("shelf:v1")).toContain("Safe");
    expect((await loadSaved()).saved?.library.items).toHaveLength(2);
  });
  it("does not let choices on the welcome page win over an account's settings", () => {
    useShelf.setState({ welcomed: false });
    const { updatedAt } = lib().settings;
    editSettings({ language: "pt" });
    expect(lib().settings).toMatchObject({ language: "pt", updatedAt });
  });
});

describe("getting around", () => {
  it("has an address for every page", () => {
    for (const section of SECTION_NAMES) for (const tab of tabsOf(section)) expect(fromHash(`#${section}-${tab}`)).toMatchObject({ whole: false, route: { section, tab } });
    expect(fromHash("#read")).toEqual({ whole: true, route: { section: "read", tab: "reading" } });
    expect([fromHash("#nope"), fromHash("#year-nope"), makeRoute("toString")]).toEqual([null, null, null]);
  });
  it("shows Settings and About in place of a shelf, and goes back", () => {
    const stop = connectHash();
    go({ section: "read", tab: "done" });
    openSide("settings");
    expect(useUi.getState().side).toBe("settings");
    window.location.hash = "#read-done";
    window.dispatchEvent(new Event("hashchange"));
    expect(useUi.getState()).toMatchObject({ side: null, route: { section: "read", tab: "done" } });
    stop();
  });
  it("follows the address, and closes what was open", () => {
    const stop = connectHash();
    go({ section: "read", tab: "done" }, "x");
    expect(location.hash).toBe("#read-done");
    expect(useUi.getState().filters["read-done"]).toBe("x");
    openItem("x");
    expect(useUi.getState().dialog).toEqual({ type: "item", id: "x" });
    closeDialog();
    setYear(2025);
    openArchive({ location: "theater" });
    expect(useUi.getState()).toMatchObject({ year: 2025, route: { section: "year", tab: "archive" }, archive: { category: "all", location: "theater" } });
    stop();
  });
});

describe("sync", () => {
  /** Two devices share this; the store plays whichever is awake. */
  const shared = (start: Library | null = null): Remote & { held: Library | null; pushes: number } => {
    const remote = {
      held: start,
      pushes: 0,
      pull: async () => remote.held,
      push: async (_before: Library | null, after: Library) => {
        remote.held = after;
        remote.pushes++;
      },
    };
    return remote;
  };
  it("brings in what the account has, then sends changes", async () => {
    const remote = shared({ ...emptyLibrary(), items: [book("From my phone")] });
    putItems([book("From this laptop")]);
    const stop = startSync(remote, { demo: "discard" });
    await vi.advanceTimersByTimeAsync(10);
    expect(lib().items.map((i) => i.title).sort()).toEqual(["From my phone", "From this laptop"]);
    putItems([book("A third")]);
    await vi.advanceTimersByTimeAsync(2000);
    expect(remote.held?.items).toHaveLength(3);
    expect(useSync.getState().state).toBe("saved");
    stop();
    expect(useSync.getState().state).toBe("off");
  });
  it("fills in an audiobook's length and a game's country by itself, keeping what you typed", async () => {
    const audio = { ...book("Heard"), format: "Audiobook" as const };
    const typed = { ...book("Typed"), format: "Audiobook" as const, audioMins: 60 };
    const game = makeItem({ kind: "game", title: "Tunic™", platform: "Steam" });
    const remote = shared({ ...emptyLibrary(), items: [audio, typed, game] });
    vi.stubGlobal("fetch", async (url: string) => Response.json(url.includes("audiobook") ? { mins: 970 } : url.includes("/deck") ? { valve: "verified", players: null } : { steam: {}, titles: { Tunic: "CA" }, authors: {}, movies: {} }));
    const stop = startSync(remote, { demo: "discard" });
    await vi.advanceTimersByTimeAsync(5000);
    stop();
    expect(lib().items.map((i) => i.audioMins)).toEqual([970, 60, null]);
    expect(remote.held?.items[2]).toMatchObject({ country: "CA", deck: { valve: "verified", players: null } });
  });
  it("finds an author's country once and gives it to all their books, however the name is written", async () => {
    const by = (title: string, creator: string, country: string | null = null) => ({ ...book(title), creator, country });
    const remote = shared({ ...emptyLibrary(), items: [by("One", "ANA DA SILVA"), by("Two", "Bia Reis, Caio Luz"), by("Three", "Davi Sá", "PT"), by("Four", "davi sá")] });
    const asked: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      const authors = new URL(url, "http://x").searchParams.get("authors");
      if (authors) asked.push(authors);
      return Response.json({ steam: {}, titles: {}, authors: { "Ana da Silva": "BR", "Caio Luz": "AO" }, movies: {}, hits: [] });
    });
    const stop = startSync(remote, { demo: "discard" });
    await vi.advanceTimersByTimeAsync(5000);
    stop();
    expect(asked).toEqual(["Ana da Silva\nBia Reis\nCaio Luz"]);
    expect(lib().items.map((i) => i.country)).toEqual(["BR", "AO", "PT", "PT"]);
  });
  it("takes in what the e-reader said, sends it on, and asks only for news after that", async () => {
    const remote = shared({ ...emptyLibrary(), items: [book()] });
    vi.stubGlobal("fetch", async () => Response.json({ hits: [] }));
    const seen: number[] = [];
    const report: ReaderReport = { bookId: "k1", stamp: "s1", at: "2026-12-01T00:00:00.000Z", title: "Kindred", creator: "", year: null, kind: "book_fiction", pages: 264, state: "active", percent: 40, startedAt: null, finishedAt: null, lastReadAt: null, timeMins: 60, highlights: [] };
    const reports = async (known: ReadonlyMap<string, string>) => (seen.push(known.size), known.get("k1") === "s1" ? [] : [report]);
    const once = async (): Promise<void> => {
      const stop = startSync({ ...remote, push: remote.push, pull: remote.pull, reports }, { demo: "discard" });
      await vi.advanceTimersByTimeAsync(2000);
      stop();
    };
    await once();
    expect(remote.held?.items).toMatchObject([{ title: "Kindred", status: "active", runs: [{ percent: 40 }], reader: { id: "k1" } }]);
    await once();
    expect(seen).toEqual([0, 1]);
    removeItem(lib().items[0]!.id);
    await once();
    expect(lib().items).toEqual([]);
  });
  it("never sends the sample", async () => {
    startDemo();
    const remote = shared();
    const stop = startSync(remote, { demo: "keep" });
    editItem(lib().items[0]!.id, toggleFavorite);
    await vi.advanceTimersByTimeAsync(3000);
    expect(remote.pushes).toBe(0);
    stop();
  });
  it("says it stopped, in the reader's language, and tries again", async () => {
    setLocale("pt");
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const remote = shared();
    const pull = vi.fn(remote.pull).mockRejectedValueOnce(new Error("raw database words"));
    const stop = startSync({ ...remote, pull, push: remote.push }, { demo: "keep" });
    await vi.advanceTimersByTimeAsync(10);
    expect(useSync.getState()).toMatchObject({ state: "error", error: "A sincronização falhou." });
    putItems([book()]);
    await vi.advanceTimersByTimeAsync(2000);
    expect(useSync.getState().state).toBe("saved");
    expect(remote.held?.items).toHaveLength(1);
    stop();
  });
});

describe("the artifact's own storage", () => {
  function pages() {
    const docs = new Map<string, Record<string, unknown>>();
    let writes = 0;
    const collection: ArtifactCollection = {
      get: async () => ({ docs: [...docs].map(([id, data]) => ({ id, exists: true, data: () => data })), metadata: { fromCache: false } }),
      doc: (id) => ({ set: async (data) => (writes++, void docs.set(id, structuredClone(data))), delete: async () => (writes++, void docs.delete(id)) }),
    };
    return { collection, docs, writes: () => writes };
  }
  it("gives back what it was given and writes only what changed", async () => {
    const { collection, writes } = pages();
    const remote = artifactRemote(collection);
    expect(await remote.pull()).toBeNull();
    const item = book();
    const one: Library = { ...emptyLibrary(), items: [item, book("Two")], plan: [makePlanItem(item.id, 2026, "Q2")] };
    await remote.push(null, one);
    expect(writes()).toBe(4);
    expect(await remote.pull()).toEqual(one);
    await remote.push(one, { ...one, items: [item] });
    expect(writes()).toBe(5);
    expect((await remote.pull())?.items).toEqual([item]);
  });
  it("does not trust an answer from the cache", async () => {
    const { collection } = pages();
    await expect(artifactRemote({ ...collection, get: async () => ({ docs: [], metadata: { fromCache: true } }) }).pull()).rejects.toThrow("have not loaded");
  });
});

describe("shelf's own API", () => {
  const schema = z.object({ ok: z.boolean() });
  const answer = (body: unknown, status = 200): void => void vi.stubGlobal("fetch", async () => Response.json(body, { status }));
  it("checks answers and puts failures in the reader's words", async () => {
    answer({ ok: true });
    expect(await callApi("/x", schema)).toEqual({ ok: true });
    setLocale("pt");
    answer({ error: "slow_down", service: "TMDB" }, 429);
    await expect(callApi("/x", schema)).rejects.toThrow("TMDB pediu para irmos mais devagar");
    answer("<html>", 500);
    await expect(callApi("/x", schema)).rejects.toThrow("não está respondendo");
    answer({ ok: "maybe" });
    await expect(callApi("/x", schema)).rejects.toThrow("não está respondendo");
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError()));
    await expect(callApi("/x", schema)).rejects.toThrow("sem internet");
  });
});
