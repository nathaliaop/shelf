"use client";

import { useState } from "react";
import type { MediaItem, Motif } from "@/domain/types";
import css from "./Cover.module.css";

/** Cut-paper drawings on a 60 x 90 sheet. */
const SHAPES: Record<Motif, string> = {
  arch: "M10 90V50a20 20 0 0 1 40 0V90H40V52a10 10 0 0 0-20 0V90Z",
  sun: "M30 28a17 17 0 1 0 .1 0ZM-30 74H90V78H-30Z",
  wave: "M-60 55q15-14 30 0t30 0 30 0 30 0 30 0 30 0V66q-15 14-30 0t-30 0-30 0-30 0-30 0-30 0ZM-60 76q15-14 30 0t30 0 30 0 30 0 30 0 30 0V99H-60Z",
  door: "M16 30H44V90H16ZM37 58a3.500 3.500 0 1 0 .1 0Z",
  star: "M30 24l7 16 17 1-13 12 4 17-15-9-15 9 4-17L6 41l17-1Z",
  flame: "M30 20c14 14 19 25 19 36a19 19 0 0 1-38 0c0-8 5-14 9-18 1 6 4 8 6 8 1-9-1-16 4-26Z",
  peak: "M-2 94L24 36l12 22 8-12L72 94Z",
  leaf: "M30 20c20 12 22 36 2 56V90H28V76C8 56 10 32 30 20Z",
  crown: "M8 70V34l13 15 9-22 9 22 13-15V70Z",
  moon: "M38 22a25 25 0 1 0 14 38a20 20 0 0 1-14-38Z",
  grid: "M10 28h17v17H10ZM33 28h17v17H33ZM10 51h17v17H10ZM33 51h17v17H33Z",
  eye: "M3 50q27-32 54 0q-27 32-54 0ZM30 39a11 11 0 1 0 .1 0Z",
};
/** Sheet colour and cut-out colour. */
const TONES: readonly (readonly [string, string])[] = [
  ["#e8796b", "#fff1de"],
  ["#6c93c7", "#f3f8ff"],
  ["#8d77bd", "#ffe38a"],
  ["#6fa66b", "#f4f7cf"],
  ["#7fb7be", "#ffffff"],
  ["#f2b84b", "#c24a3a"],
  ["#e79bb8", "#7b2f55"],
  ["#4c5a86", "#f7d774"],
];

/** Older Steam games only have a wide header image, not a vertical library capsule. */
const steamFallback = (url: string): string | null =>
  /^https:\/\/[^/]+\.steamstatic\.com\/.*\/library_600x900\.jpg(\?.*)?$/.test(url) ? url.replace(/library_600x900\.jpg/, "header.jpg") : null;

/** The real cover when there is one that loads, otherwise the title's own drawing. While it loads the paper is blank, so one picture never turns into another. */
export function Cover({ item }: { item: Pick<MediaItem, "coverUrl" | "art"> }) {
  const [fallbackFor, setFallbackFor] = useState<string | null>(null);
  const [broken, setBroken] = useState<string | null>(null);
  const [ground, shape] = TONES[item.art.tone] ?? TONES[0]!;
  const src = item.coverUrl && fallbackFor === item.coverUrl ? (steamFallback(item.coverUrl) ?? item.coverUrl) : item.coverUrl;
  const showImage = Boolean(src) && src !== broken;
  const handleError = (): void => {
    if (!item.coverUrl) return;
    const alt = fallbackFor !== item.coverUrl ? steamFallback(item.coverUrl) : null;
    if (alt) setFallbackFor(item.coverUrl);
    else setBroken(src);
  };
  return (
    <span className={css.cover} style={showImage ? undefined : { background: ground, color: shape }}>
      {!showImage && <svg viewBox="0 0 60 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <path d={SHAPES[item.art.motif]} fill="currentColor" fillRule="evenodd" />
      </svg>}
      {showImage && <img src={src ?? ""} alt="" loading="lazy" referrerPolicy="no-referrer" onError={handleError} />}
    </span>
  );
}
