import { beforeEach, expect, it, vi } from "vitest";
import { makeItem, makeRun } from "@/domain/factory";
import { emptyLibrary } from "@/domain/factory";
import { today } from "@/domain/dates";
import { useShelf } from "@/store/shelfStore";

const callApi = vi.hoisted(() => vi.fn());
vi.mock("@/services/http", () => ({ callApi }));

const episode = (number: number) => ({ id: `s1e${number}`, season: 1, number, title: "", mins: 40, airDate: "2026-01-01" });
const show = makeItem({ id: "show", kind: "tv", title: "Slow Horses", source: "tmdb", externalId: "1", status: "finished", episodes: [episode(1)], runs: [makeRun({ startedAt: "2026-01-01", finishedAt: "2026-01-02", progress: 1, watched: [{ episodeId: "s1e1", at: "2026-01-02" }] })] });
const film = makeItem({ id: "film", kind: "movie", title: "Dune", source: "tmdb", externalId: "2", status: "queued" });
const dropped = makeItem({ id: "off", kind: "tv", title: "Lost", source: "tmdb", externalId: "3", status: "dropped" });
const answer = { creator: "", country: null, minsPerUnit: null, releaseDate: null, episodes: [] };

beforeEach(() => {
  vi.resetModules();
  callApi.mockReset();
  localStorageStub.clear();
  useShelf.setState({ library: { ...emptyLibrary(), items: [show, film, dropped] }, demo: false });
});
const kept = new Map<string, string>();
const localStorageStub = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k), clear: () => kept.clear() };
vi.stubGlobal("localStorage", localStorageStub);

const load = async () => ({ ...(await import("@/services/news")), store: (await import("@/store/shelfStore")).useShelf });

it("asks once a day, brings a season that came back, and leaves alone what has nothing new", async () => {
  const { findNews, store } = await load();
  store.setState({ library: { ...emptyLibrary(), items: [show, film, dropped] }, demo: false });
  callApi.mockImplementation(async (url: string) => (url.includes("id=1&") ? { ...answer, episodes: [episode(1), episode(2)] } : answer));
  await findNews(store.getState().library.items);
  const [back, same] = store.getState().library.items;
  expect(back).toMatchObject({ status: "active", episodes: [{ id: "s1e1" }, { id: "s1e2" }] });
  expect(same).toBe(film);
  expect(callApi).toHaveBeenCalledTimes(2);
  await findNews(store.getState().library.items);
  expect(callApi).toHaveBeenCalledTimes(2);
  expect(JSON.parse(kept.get("shelf:news")!)).toEqual({ day: today(), ids: ["show", "film"] });
});

it("tries again later when there was no answer", async () => {
  const { findNews } = await load();
  callApi.mockRejectedValueOnce(new Error("offline")).mockResolvedValue(answer);
  await findNews([show]);
  await findNews([show]);
  expect(callApi).toHaveBeenCalledTimes(2);
});
