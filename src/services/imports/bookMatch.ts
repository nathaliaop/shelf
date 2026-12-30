import { normalizeTitle, plain } from "@/domain/text";
import type { SearchHit } from "../search/types";
import type { Past } from "./history";

/** Files write subtitles in many ways: "Range — Why…", "2001 - Odisseia…", "Free: My…". */
const mainOf = (title: string): string => title.split(/[:;(–—]| - /)[0]!.trim() || title;
export const authorOf = (past: Past): string => past.creator.split(/[,&;]/)[0]!.trim();
const surnameOf = (past: Past): string => normalizeTitle(authorOf(past).split(" ").at(-1) ?? "");
const SMALL = new Set("a an as and da das de do dos e em in le la les na no nos o of on os the to um uma".split(" "));
const wordsOf = (title: string): Set<string> => new Set(plain(title).split(/[^\p{L}\p{N}]+/u).filter((w) => w && !SMALL.has(w)));

export const isBy = (past: Past, hit: SearchHit): boolean => normalizeTitle(hit.creator).includes(surnameOf(past));

/** What to search for, one after the other until something fits. A long subtitle finds nothing. */
export function bookQueries(past: Past): string[] {
  const main = mainOf(past.title);
  const surname = authorOf(past).split(" ").at(-1) ?? "";
  return [...new Set([`${main} ${authorOf(past)}`, `${main} ${surname}`, main].map((q) => q.trim().slice(0, 120)))];
}

/** 2 for the same name, 1 when one name is inside the other, 0 for another book. */
export function likeness(past: Past, name: string): number {
  if (!name) return 0;
  const same = [normalizeTitle(past.title), normalizeTitle(mainOf(past.title))];
  if (same.includes(normalizeTitle(name)) || same.includes(normalizeTitle(mainOf(name)))) return 2;
  const [short, long] = [wordsOf(past.title), wordsOf(name)].sort((a, b) => a.size - b.size) as [Set<string>, Set<string>];
  const words = [...short];
  const says = words.length > 1 || (words[0]?.length ?? 0) > 6;
  return says && words.every((w) => long.has(w)) ? 1 : 0;
}

/** The same book, by the same author: studies of a famous book often carry its very name. One with a cover goes first. */
export function bestBook(past: Past, hits: SearchHit[]): SearchHit | undefined {
  return hits
    .filter((h) => isBy(past, h))
    .map((hit) => ({ hit, fits: Math.max(likeness(past, hit.title), likeness(past, hit.subtitle)) }))
    .filter((h) => h.fits)
    .sort((a, b) => b.fits - a.fits || Number(Boolean(b.hit.coverUrl)) - Number(Boolean(a.hit.coverUrl)))[0]?.hit;
}
