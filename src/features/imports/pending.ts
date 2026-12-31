"use client";

import { useEffect, useMemo } from "react";
import { create } from "zustand";
import { pendingIn } from "@/domain/pending";
import { useLibrary } from "@/features/shared/hooks";

/** What was pending the last time the list was open. It may stay so for good, and then it is not news. */
const SEEN = "shelf:pending-seen";
/** A new title spends a moment without its country, until it is looked up. */
const SETTLES_IN = 6000;

const readSeen = (): Set<string> => {
  try {
    return new Set((localStorage.getItem(SEEN) ?? "").split(",").filter(Boolean));
  } catch {
    return new Set();
  }
};
const usePending = create<{ seen: Set<string>; waits: boolean }>(() => ({ seen: readSeen(), waits: false }));

/** Call where the list is shown: all of it counts as seen, and what comes later does not. */
export function useSeePending(): void {
  const items = useLibrary().items;
  useEffect(() => {
    const now = pendingIn(items);
    usePending.setState({ seen: new Set(now) });
    try {
      localStorage.setItem(SEEN, now.join(","));
    } catch {
      // The browser keeps nothing here, so the dot is back next time.
    }
  }, [items]);
}

/** Whether something new waits for you in "What is missing". */
export const useHasPending = (): boolean => usePending((s) => s.waits);

/** Keeps that answer. Once in the whole app. */
export function useWatchPending(): void {
  const items = useLibrary().items;
  const seen = usePending((s) => s.seen);
  const fresh = useMemo(() => pendingIn(items).filter((p) => !seen.has(p)).join(), [items, seen]);
  useEffect(() => {
    if (!fresh) return usePending.setState({ waits: false });
    const timer = setTimeout(() => usePending.setState({ waits: true }), SETTLES_IN);
    return () => clearTimeout(timer);
  }, [fresh]);
}
