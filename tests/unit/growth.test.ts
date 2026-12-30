import { afterEach, expect, it, vi } from "vitest";
import { anotherEdition, makeItem, makeRun } from "@/domain/factory";
import { doneBefore } from "@/domain/mutations";
import { searchOpenLibrary } from "@/server/providers/openlibrary";

afterEach(() => vi.unstubAllGlobals());

it("guesses the shelf of a book from its subjects", async () => {
  const guess = async (...subject: string[]) => {
    vi.stubGlobal("fetch", async () => Response.json({ docs: [{ key: "/works/OL1W", title: "A", subject }] }));
    return (await searchOpenLibrary("a", "en"))[0]?.kind;
  };
  expect(await guess("Personal finance", "Success")).toBe("book_growth");
  expect(await guess("Habit", "Self-help techniques", "Nonfiction")).toBe("book_growth");
  expect(await guess("Biography", "Murder")).toBe("book_nonfiction");
  expect(await guess("Fiction", "Success")).toBe("book_fiction");
  expect(await guess("Computer programming")).toBe("book_technical");
});

it("starts another edition with nothing of the reading of the first", () => {
  const first = makeItem({ kind: "book_fiction", title: "Piranesi", creator: "Susanna Clarke", source: "openlibrary", externalId: "/works/OL1W", status: "active", format: "Physical", favorite: true, runs: [makeRun({ startedAt: "2026-01-01" })] });
  const second = anotherEdition(first);
  expect(second).toMatchObject({ title: "Piranesi", creator: "Susanna Clarke", externalId: "/works/OL1W", status: "queued", favorite: false, runs: [], format: null });
  expect(second.id).not.toBe(first.id);
});

it("ticks every episode aired of a show seen already, and keeps going when more are to come", () => {
  const episode = (number: number, airDate: string) => ({ id: `s1e${number}`, season: 1, number, title: "", mins: 40, airDate });
  const over = makeItem({ kind: "tv", title: "Dark", episodes: [episode(1, "2017-12-01"), episode(2, "2017-12-01")] });
  expect(doneBefore("2020-05-05", "2026-01-01")(over)).toMatchObject({ status: "finished", runs: [{ finishedAt: "2020-05-05", progress: 2, timeMins: 80, watched: [{ at: "2020-05-05" }, { at: "2020-05-05" }] }] });
  const going = { ...over, episodes: [...over.episodes, episode(3, "2030-01-01")] };
  expect(doneBefore(null, "2026-01-01")(going)).toMatchObject({ status: "active", runs: [{ finishedAt: null, progress: 2 }] });
});
