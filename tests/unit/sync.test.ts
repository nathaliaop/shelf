import { describe, expect, it } from "vitest";
import { sampleLibrary } from "@/data/sample";
import { emptyLibrary, makeItem } from "@/domain/factory";
import { mergeLibraries } from "@/domain/merge";
import { diffRows, toRows } from "@/services/sync/rows";

const at = (n: number): string => new Date(Date.UTC(2026, 0, n)).toISOString();

describe("merge", () => {
  it("gives back what a page left open since before could not keep, and lets go of what was taken off", () => {
    const whole = makeItem({ kind: "game", title: "Portal", updatedAt: at(1), withWhom: ["Ana"], dlcs: [{ id: "1", title: "Extra", coverUrl: null, played: false, checked: false, guessed: false }] });
    const dropped = { ...whole, knows: 0, withWhom: [], dlcs: [] };
    const both = (a: typeof whole, b: typeof whole) => [mergeLibraries(lib({ items: [a] }), lib({ items: [b] })), mergeLibraries(lib({ items: [b] }), lib({ items: [a] }))].map((l) => l.items[0]!);
    for (const stripped of [dropped, { ...dropped, updatedAt: at(2) }]) for (const merged of both(whole, stripped)) expect(merged).toEqual({ ...whole, updatedAt: stripped.updatedAt });
    for (const merged of both(whole, { ...whole, withWhom: [], dlcs: [], updatedAt: at(2) })) expect([merged.withWhom, merged.dlcs]).toEqual([[], []]);
  });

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
