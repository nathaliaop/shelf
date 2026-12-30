"use client";

import { useMemo } from "react";
import { yearStats, type YearStats } from "@/domain/stats";
import { useLibrary, useToday } from "@/features/shared/hooks";
import { useUi } from "@/store/uiStore";

export function useYearStats(): { year: number; stats: YearStats } {
  const library = useLibrary();
  const now = useToday();
  const year = useUi((s) => s.year);
  return { year, stats: useMemo(() => yearStats(library, year, now), [library, year, now]) };
}
