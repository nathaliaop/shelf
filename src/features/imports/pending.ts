"use client";

import { useEffect } from "react";
import { create } from "zustand";
import { hasPending } from "@/domain/pending";
import { useLibrary } from "@/features/shared/hooks";

/** A new title spends a moment without its country, until it is looked up. */
const SETTLES_IN = 6000;

const usePending = create<{ waits: boolean }>(() => ({ waits: false }));

/** Whether something waits for you in "What is missing". It stays so until the list is empty. */
export const useHasPending = (): boolean => usePending((s) => s.waits);

/** Keeps that answer. Once in the whole app. */
export function useWatchPending(): void {
  const waits = hasPending(useLibrary().items);
  useEffect(() => {
    if (!waits) return usePending.setState({ waits });
    const timer = setTimeout(() => usePending.setState({ waits }), SETTLES_IN);
    return () => clearTimeout(timer);
  }, [waits]);
}
