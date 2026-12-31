/** Words with no accents or capitals, so "cafe" finds "Café". Other alphabets are left whole. */
export const plain = (text: string): string => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const spaced = (text: string): string => ` ${plain(text).replace(/[^\p{L}\p{N}]+/gu, " ").trim()}`;
/** Whether a title has what was typed, from the start of one of its words: "met" is in "How I Met Your Mother", "eth" is not in "Something". */
export const hasWords = (title: string, typed: string): boolean => spaced(title).includes(spaced(typed));
/** As above, but writing that puts no space between words, such as Japanese, is found anywhere in it. */
export const mentions = (name: string, typed: string): boolean => (/[\u3040-\u30ff\u3400-\u9fff]/.test(typed) ? plain(name).includes(plain(typed.trim())) : hasWords(name, typed));

const FEW = 4;
/** As above, but a few letters only find the names that begin with them: "me" is somebody typing "Metaphor", not looking for "How I Met Your Mother". */
export const isTyping = (names: string[], typed: string): boolean => names.some((name) => (typed.length < FEW ? spaced(name).startsWith(spaced(typed)) : hasWords(name, typed)));

/** An ISBN, or the shop's own code for a Kindle edition, which has none. */
export const EDITION_CODE = /^(\d{13}|\d{9}[\dXx]|B0[0-9A-Z]{8})$/;
/** A title down to its letters and digits, to tell if two sources mean the same thing. */
export const normalizeTitle = (title: string): string =>
  title
    // Before normalizing, which would spell the sign out as the letters "TM".
    .replace(/[™®©]/g, "")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/^the legend of /, "")
    .replace(/[^\p{L}\p{N}]+/gu, "");

/** Some catalogues put the name again under the name, with the edition after it. Then there is nothing new to read. */
export const saysMore = (subtitle: string, title: string): boolean => Boolean(subtitle) && !normalizeTitle(subtitle).startsWith(normalizeTitle(title));

/** A book without its subtitle: "Mindset: The New Psychology of Success" is "Mindset" in most catalogues. */
export const mainTitle = (title: string): string => title.split(/: | [-–—] | \(/)[0]!.trim() || title;

export interface Piece {
  text: string;
  hit: boolean;
}

/** Cuts a text around the words that were searched for, wherever its accents and capitals are. */
export function markMatches(text: string, words: string[]): Piece[] {
  const letters = Array.from(text.normalize("NFC"));
  // Which letter each character of the plain text came from.
  const from: number[] = [];
  let flat = "";
  letters.forEach((letter, i) => {
    const p = plain(letter);
    flat += p;
    for (let n = 0; n < p.length; n++) from.push(i);
  });
  const hits = new Set<number>();
  for (const word of words) for (let at = flat.indexOf(word); word && at >= 0; at = flat.indexOf(word, at + word.length)) for (let n = at; n < at + word.length; n++) hits.add(from[n]!);
  const pieces: Piece[] = [];
  letters.forEach((letter, i) => {
    const last = pieces.at(-1);
    if (last && last.hit === hits.has(i)) last.text += letter;
    else pieces.push({ text: letter, hit: hits.has(i) });
  });
  return pieces;
}

const ENOUGH = 600;
/** The start of a long text, up to the end of a sentence, without the marks of a web page. */
export function opening(text: string): string {
  const [first = ""] = text
    .replace(/<[^>]+>/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .split(/\n\s*-{3,}|\(\[?source/i);
  const plain = first.replace(/^#+ /gm, "").replace(/[*_]+/g, "").replace(/\s+/g, " ").trim();
  if (plain.length <= ENOUGH) return plain;
  const cut = plain.slice(0, ENOUGH);
  // A short word before the dot is "Dr." or "J.", not the end of anything.
  const end = [...cut.matchAll(/(?:\p{L}{3}|["”)\d])[.!?]["”)]?(?= )/gu)].at(-1);
  return end && end.index > ENOUGH / 3 ? cut.slice(0, end.index + end[0].length) : `${cut.slice(0, cut.lastIndexOf(" "))}…`;
}

const WORDS = {
  en: /\b(the|of|and|to|in|is|with|his|her|their|from)\b/gi,
  pt: /(?<!\p{L})(o|os|um|uma|não|em|do|da|dos|das|no|na|com|são|ao|à|seu|sua)(?!\p{L})/giu,
};
/** Whether a text is in this language, by its smallest words. */
export function isWrittenIn(text: string, lang: keyof typeof WORDS): boolean {
  const many = (of: keyof typeof WORDS): number => text.match(WORDS[of])?.length ?? 0;
  return many(lang) > many(lang === "en" ? "pt" : "en") && many(lang) * 12 > text.split(/\s+/).length;
}
