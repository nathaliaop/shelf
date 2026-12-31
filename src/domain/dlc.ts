import type { ItemEdit } from "./mutations";
import { isComplete100, lastFinished, totalMins } from "./progress";
import type { Dlc, MediaItem } from "./types";

export type KnownDlc = Omit<Dlc, "played" | "checked" | "guessed">;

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

/** Less than this is only a look at the game. */
const PLAYED_MINS = 120;
const reallyPlayed = (item: MediaItem): boolean =>
  item.status !== "queued" && (item.status === "finished" || lastFinished(item) !== null || isComplete100(item) || totalMins(item) >= PLAYED_MINS);
const notGuessed = (d: Dlc): boolean => !d.checked && !d.guessed;
export const needsGuess = (item: MediaItem): boolean => item.status !== "queued" && item.dlcs.some(notGuessed);

/**
 * Ticks the DLCs of a game you really played, for you to take off the ones you did not. Once for each.
 * One that comes after you went through the others was bought later, and where you ticked by hand your ticks are the answer: both are left alone.
 */
export const guessDlcs: ItemEdit = (item) => {
  if (!needsGuess(item)) return item;
  const yours = item.dlcs.some((d) => d.checked || (d.played && !d.guessed));
  const tick = !yours && reallyPlayed(item);
  return { ...item, dlcs: item.dlcs.map((d) => (notGuessed(d) ? { ...d, played: d.played || tick, guessed: true } : d)) };
};

export const keepDlc =
  ({ id, title, coverUrl }: KnownDlc): ItemEdit =>
  (item) =>
    item.dlcs.some((d) => d.id === id) ? item : guessDlcs({ ...item, dlcs: [...item.dlcs, { id, title, coverUrl, played: false, checked: false, guessed: false }] });

export const dropDlc =
  (id: string): ItemEdit =>
  (item) => ({ ...item, dlcs: item.dlcs.filter((d) => d.id !== id) });

/** A tap is your word on that one, so no other device undoes it, whether or not you go through the rest. */
export const toggleDlc =
  (id: string): ItemEdit =>
  (item) => ({ ...item, dlcs: item.dlcs.map((d) => (d.id === id ? { ...d, played: !d.played, checked: true } : d)) });

/** You looked through the ones of this game: what has no tick was not played. */
export const checkDlcs: ItemEdit = (item) => ({ ...item, dlcs: item.dlcs.map((d) => ({ ...d, checked: true })) });

const waits = (item: MediaItem, open: string[]): boolean => open.includes(item.id) || item.dlcs.some((d) => !d.checked);
const startedWith = (items: MediaItem[]): MediaItem[] => items.filter((i) => i.status !== "queued" && i.dlcs.length > 0).sort((a, b) => a.title.localeCompare(b.title));

/** Games you started with a DLC you never said a word about, and the ones you are still going through. One bought later brings its game back. */
export const dlcsToCheck = (items: MediaItem[], open: string[] = []): MediaItem[] => startedWith(items).filter((i) => waits(i, open));
/** The other ones, to look at again. */
export const dlcsChecked = (items: MediaItem[], open: string[] = []): MediaItem[] => startedWith(items).filter((i) => !waits(i, open));
