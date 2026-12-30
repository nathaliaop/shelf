"use client";

import { useMemo, useSyncExternalStore } from "react";
import { today } from "@/domain/dates";
import type { Library, MediaItem } from "@/domain/types";
import { useShelf } from "@/store/shelfStore";
import { setFilter, useUi } from "@/store/uiStore";

export const useLibrary = (): Library => useShelf((s) => s.library);
export function useItems(keep: (item: MediaItem) => boolean): MediaItem[] {
  const items = useShelf((s) => s.library.items);
  return useMemo(() => items.filter(keep), [items, keep]);
}
export const useToday = (): string => today();

const WIDE = "(min-width: 860px)";
const onWide = (tell: () => void): (() => void) => {
  const query = matchMedia(WIDE);
  query.addEventListener("change", tell);
  return () => query.removeEventListener("change", tell);
};
/** Room for a whole section on one page. The same width that puts titles in two columns. */
export const useWide = (): boolean => useSyncExternalStore(onWide, () => matchMedia(WIDE).matches, () => false);

/** A filter remembered while you move around, falling back when its value no longer exists. */
export function useFilter<T extends string>(key: string, values: readonly T[]): [T, (value: T) => void] {
  const saved = useUi((s) => s.filters[key]);
  const value = values.find((v) => v === saved) ?? values[0];
  if (value === undefined) throw new Error(`Filter ${key} has no values`);
  return [value, (next) => setFilter(key, next)];
}
