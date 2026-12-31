import type { Library, MediaItem } from "./types";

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

/** What you said once stands: a DLC you went through, and what nobody knows. A device that had not heard of it yet, or a page left open since before shelf could keep it, does not undo it, however late that one saved. */
function keepSaid(item: MediaItem, copies: (MediaItem | undefined)[]): MediaItem {
  const said = new Map(copies.flatMap((copy) => copy?.dlcs.filter((d) => d.checked) ?? []).map((d) => [d.id, d]));
  const unknown = [...new Set([...item.unknown, ...copies.flatMap((copy) => copy?.unknown ?? [])])];
  const dlcs = item.dlcs.some((d) => !d.checked && said.has(d.id)) ? item.dlcs.map((d) => (d.checked ? d : (said.get(d.id) ?? d))) : item.dlcs;
  return dlcs === item.dlcs && unknown.length === item.unknown.length ? item : { ...item, dlcs, unknown };
}

/** Last edit wins, title by title. A delete beats any edit made before it. */
export function mergeLibraries(local: Library, remote: Library): Library {
  const tombstones = { ...remote.tombstones };
  for (const [id, at] of Object.entries(local.tombstones)) if (!tombstones[id] || at > tombstones[id]) tombstones[id] = at;
  const [mine, theirs] = [local, remote].map(({ items: all }) => new Map(all.map((i) => [i.id, i])));
  const items = newest(local.items, remote.items, tombstones).map((i) => keepSaid(i, [mine!.get(i.id), theirs!.get(i.id)]));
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
