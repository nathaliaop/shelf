import { plain } from "./text";

/** A slip in a short word makes another word, so those have to be right. Long ones may have two. */
const slipsIn = (word: string): number => (word.length < 5 || /\d/.test(word) ? 0 : word.length < 8 ? 1 : 2);

/**
 * How many letters were missed, added, changed or swapped with the next one between what was typed and the closest start of a word.
 * The start is enough: the rest may be still to type.
 */
function slips(typed: string, word: string): number {
  let before: number[] = [];
  let row = Array.from({ length: word.length + 1 }, (_, i) => i);
  for (let y = 1; y <= typed.length; y++) {
    const next = [y];
    for (let x = 1; x <= word.length; x++) {
      const same = typed[y - 1] === word[x - 1];
      next[x] = Math.min(row[x]! + 1, next[x - 1]! + 1, row[x - 1]! + (same ? 0 : 1));
      if (y > 1 && x > 1 && typed[y - 1] === word[x - 2] && typed[y - 2] === word[x - 1]) next[x] = Math.min(next[x]!, before[x - 2]! + 1);
    }
    before = row;
    row = next;
  }
  return Math.min(...row);
}

/** "ph" is written "f" in Portuguese. */
const wordsOf = (text: string): string[] => plain(text).replace(/ph/g, "f").split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** Whether a name has every word typed, give or take a slip of the finger: "wicher" is in "The Witcher", and "hollowknight" in "Hollow Knight". */
export function almostHas(name: string, typed: string): boolean {
  const words = wordsOf(typed);
  if (!words.some((w) => slipsIn(w))) return false;
  const own = wordsOf(name);
  /** Two words written as one, too. */
  const places = [...own, ...own.slice(1).map((word, i) => own[i]! + word)];
  return words.every((w) => places.some((place) => slips(w, place) <= slipsIn(w)));
}
