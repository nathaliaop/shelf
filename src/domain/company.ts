import type { Library, MediaItem } from "./types";

export const parsePeople = (text: string): string[] => [...new Set(text.split(",").map((p) => p.trim()).filter(Boolean))];

/** Everyone the title was with, the whole of it or only an episode. */
export const peopleOf = (item: MediaItem): string[] => [...new Set([...item.withWhom, ...Object.values(item.episodeWith).flat()])];

/** Puts someone in an episode, or takes them out. */
export const togglePerson =
  (episodeId: string, person: string) =>
  (item: MediaItem): MediaItem => {
    const { [episodeId]: now = [], ...others } = item.episodeWith;
    const next = now.includes(person) ? now.filter((p) => p !== person) : [...now, person];
    return { ...item, episodeWith: next.length ? { ...others, [episodeId]: next } : others };
  };

/** Everyone you have already written down, to offer while typing. */
export const everyone = ({ items }: Library): string[] => [...new Set(items.flatMap((i) => [...peopleOf(i), ...i.runs.flatMap((r) => r.watchedWith)]))].filter((p) => p.toLowerCase() !== "solo").sort();

/** What is still to do with each person, the one with the most first. */
export function toDoTogether({ items }: Library): { person: string; items: MediaItem[] }[] {
  const groups = new Map<string, MediaItem[]>();
  for (const item of items) if (item.status === "queued" || item.status === "active") for (const person of item.withWhom) groups.set(person, [...(groups.get(person) ?? []), item]);
  return [...groups].map(([person, list]) => ({ person, items: list })).sort((a, b) => b.items.length - a.items.length || a.person.localeCompare(b.person));
}
