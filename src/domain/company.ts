import type { Library, MediaItem } from "./types";

export const parsePeople = (text: string): string[] => [...new Set(text.split(",").map((p) => p.trim()).filter(Boolean))];

/** Everyone you have already written down, to offer while typing. */
export const everyone = ({ items }: Library): string[] => [...new Set(items.flatMap((i) => [...i.withWhom, ...i.runs.flatMap((r) => r.watchedWith)]))].filter((p) => p.toLowerCase() !== "solo").sort();

/** What is still to do with each person, the one with the most first. */
export function toDoTogether({ items }: Library): { person: string; items: MediaItem[] }[] {
  const groups = new Map<string, MediaItem[]>();
  for (const item of items) if (item.status === "queued" || item.status === "active") for (const person of item.withWhom) groups.set(person, [...(groups.get(person) ?? []), item]);
  return [...groups].map(([person, list]) => ({ person, items: list })).sort((a, b) => b.items.length - a.items.length || a.person.localeCompare(b.person));
}
