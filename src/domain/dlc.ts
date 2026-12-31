import type { ItemEdit } from "./mutations";
import type { Dlc, MediaItem } from "./types";

export type KnownDlc = Omit<Dlc, "played" | "checked">;

/** "Escape Simulator: Magic DLC" is "Magic" on the page of that game. */
export function dlcName(name: string, game: string): string {
  const plain = (text: string): string => text.replace(/[™®©]/g, "").replace(/\s+/g, " ").trim();
  const whole = plain(name);
  const title = plain(game);
  const own = whole.toLowerCase().startsWith(title.toLowerCase()) ? whole.slice(title.length) : whole;
  // What comes after the title has to be a new word: "Portal 2" is not the "2" of "Portal".
  const rest = own === whole || /^[\s:–—-]/.test(own) ? own.replace(/^[\s:–—-]+/, "").replace(/\s*\bDLC$/i, "") : whole;
  return rest || whole;
}

/** The ones it has that you did not say are yours. */
export const otherDlcs = <T extends KnownDlc>(known: T[], mine: Dlc[]): T[] => known.filter((d) => !mine.some((m) => m.id === d.id));

export const keepDlc =
  ({ id, title, coverUrl }: KnownDlc): ItemEdit =>
  (item) =>
    item.dlcs.some((d) => d.id === id) ? item : { ...item, dlcs: [...item.dlcs, { id, title, coverUrl, played: false, checked: false }] };

export const dropDlc =
  (id: string): ItemEdit =>
  (item) => ({ ...item, dlcs: item.dlcs.filter((d) => d.id !== id) });

export const toggleDlc =
  (id: string): ItemEdit =>
  (item) => ({ ...item, dlcs: item.dlcs.map((d) => (d.id === id ? { ...d, played: !d.played } : d)) });

/** You looked through the ones of this game: what has no tick was not played. */
export const checkDlcs: ItemEdit = (item) => ({ ...item, dlcs: item.dlcs.map((d) => ({ ...d, checked: true })) });

/** Games you started with a DLC you never said a word about. One bought later brings its game back. */
export const dlcsToCheck = (items: MediaItem[]): MediaItem[] =>
  items.filter((i) => i.status !== "queued" && i.dlcs.some((d) => !d.checked)).sort((a, b) => a.title.localeCompare(b.title));
