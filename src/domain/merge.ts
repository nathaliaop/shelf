import type { Library } from "./types";

interface Stamped {
  id: string;
  updatedAt: string;
}

const newest = <T extends Stamped>(a: T[], b: T[], dead: Record<string, string>): T[] => {
  const byId = new Map(a.map((x) => [x.id, x]));
  for (const other of b) {
    const mine = byId.get(other.id);
    if (!mine || other.updatedAt > mine.updatedAt) byId.set(other.id, other);
  }
  return [...byId.values()].filter((x) => !(dead[x.id] && dead[x.id]! >= x.updatedAt));
};

/** Last edit wins, title by title. A delete beats any edit made before it. */
export function mergeLibraries(local: Library, remote: Library): Library {
  const tombstones = { ...remote.tombstones };
  for (const [id, at] of Object.entries(local.tombstones)) if (!tombstones[id] || at > tombstones[id]) tombstones[id] = at;
  const items = newest(local.items, remote.items, tombstones);
  const alive = new Set(items.map((i) => i.id));
  return {
    version: 1,
    items,
    plan: newest(local.plan, remote.plan, tombstones).filter((p) => alive.has(p.itemId)),
    // A tie means nobody chose anything since the diary began, so what is already saved elsewhere stands.
    settings: remote.settings.updatedAt >= local.settings.updatedAt ? remote.settings : local.settings,
    tombstones,
  };
}
