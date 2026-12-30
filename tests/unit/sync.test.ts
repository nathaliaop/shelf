import { describe, expect, it } from "vitest";
import { sampleLibrary } from "@/data/sample";
import { emptyLibrary, makeItem } from "@/domain/factory";
import { mergeLibraries } from "@/domain/merge";
import { diffRows, toRows } from "@/services/sync/rows";

const at = (n: number): string => new Date(Date.UTC(2026, 0, n)).toISOString();

describe("merge", () => {
  const item = { ...makeItem({ kind: "game", title: "Celeste" }), updatedAt: at(1) };
  const lib = (patch: object) => ({ ...emptyLibrary(), ...patch });
  it("keeps the latest edit whichever side it is on", () => {
    const newer = { ...item, title: "Celeste!", updatedAt: at(2) };
    expect(mergeLibraries(lib({ items: [item] }), lib({ items: [newer] })).items).toEqual([newer]);
    expect(mergeLibraries(lib({ items: [newer] }), lib({ items: [item] })).items).toEqual([newer]);
  });
  it("takes the account's settings until you change your own", () => {
    const mine = emptyLibrary();
    const account = lib({ settings: { ...mine.settings, language: "pt" as const } });
    expect(mergeLibraries(mine, account).settings.language).toBe("pt");
    expect(mergeLibraries(lib({ settings: { ...mine.settings, updatedAt: at(1) } }), account).settings.language).toBe("auto");
  });
  it("does not bring back something deleted elsewhere", () => {
    expect(mergeLibraries(lib({ items: [item] }), lib({ tombstones: { [item.id]: at(3) } })).items).toEqual([]);
  });
  it("keeps something edited after it was deleted elsewhere", () => {
    const revived = { ...item, updatedAt: at(4) };
    expect(mergeLibraries(lib({ items: [revived] }), lib({ tombstones: { [item.id]: at(3) } })).items).toEqual([revived]);
  });
});

describe("changes", () => {
  it("only writes what changed", () => {
    const before = sampleLibrary("2026-12-20");
    const after = { ...before, items: before.items.map((i, n) => (n ? i : { ...i, favorite: !i.favorite })) };
    expect(diffRows(toRows(before), toRows(after))).toMatchObject([{ table: "media_items", upserts: [{ id: before.items[0]!.id }], deletes: [] }]);
  });
});
