import { categoryOf, isBook, isManga, KINDS } from "./kinds";
import type { MediaItem, MediaKind, Run } from "./types";

type Paces = Partial<Record<MediaKind, number>>;

/** How much reading it takes, in minutes, for your own pace to weigh as much as the first guess. */
const GUESS_WEIGHS = 150;
/** Past this many times faster or slower, the time or the pages were only partly written down. */
const TOO_ODD = 4;

const guessOf = (kind: MediaKind): number => KINDS[kind].unit?.mins ?? 0;
/** Kinds that start from the same guess are read alike, so they learn together. Technical books and manga go on their own. */
const alike = (a: MediaKind, b: MediaKind): boolean => categoryOf({ kind: a }) === categoryOf({ kind: b }) && guessOf(a) === guessOf(b);

function isTimed(run: Run, guess: number): boolean {
  if (!run.progress || !run.timeMins) return false;
  const pace = run.timeMins / run.progress;
  // What shelf itself worked out from the guess says nothing about you.
  const worked = Math.abs(run.timeMins - run.progress * guess) <= 1;
  return !worked && pace < guess * TOO_ODD && pace > guess / TOO_ODD;
}

/** Minutes a page or a chapter takes you, by kind. Starts at the guess and moves to your own pace as you read. */
export function pacesOf(items: MediaItem[]): Paces {
  const read = items.filter((i) => (isBook(i) || isManga(i)) && i.format !== "Audiobook");
  const kinds = [...new Set(items.filter((i) => isBook(i) || isManga(i)).map((i) => i.kind))];
  return Object.fromEntries(
    kinds.map((kind) => {
      const guess = guessOf(kind);
      const runs = read.filter((i) => alike(i.kind, kind)).flatMap((i) => i.runs.filter((run) => isTimed(run, guess)));
      const mins = runs.reduce((sum, run) => sum + run.timeMins, GUESS_WEIGHS);
      const units = runs.reduce((sum, run) => sum + run.progress, GUESS_WEIGHS / guess);
      return [kind, mins / units];
    }),
  );
}

/** Kept here because every estimate needs it and only the whole shelf can tell. The store sets it whenever the shelf changes. */
let yours: Paces = {};
export const setPaces = (paces: Paces): void => void (yours = paces);
export const paceOf = (kind: MediaKind): number => yours[kind] ?? guessOf(kind);
