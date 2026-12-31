"use client";

import type { ComponentType } from "react";
import { knownYears, planYears } from "@/domain/archive";
import { t } from "@/i18n";
import { useLibrary, useToday } from "@/features/shared/hooks";
import type { TabOf } from "@/store/routes";
import { setYear, useUi } from "@/store/uiStore";
import { Select } from "@/ui/Select";
import { Archive } from "./Archive";
import { Overview } from "./Overview";
import { Plan } from "./Plan";
import { Stats } from "./Stats";

const TABS: Record<TabOf<"year">, ComponentType> = { overview: Overview, plan: Plan, archive: Archive, stats: Stats };

export function YearPicker({ planning = false, onPick }: { planning?: boolean; onPick?: () => void }) {
  const library = useLibrary();
  const now = useToday();
  const year = useUi((s) => s.year);
  const years = [...new Set([...(planning ? planYears : knownYears)(library, now), year])].sort((a, b) => b - a);
  return (
    <Select
      bare
      label={t().year.label}
      value={String(year)}
      onChange={(v) => {
        setYear(Number(v));
        onPick?.();
      }}
      options={years.map((y) => ({ value: String(y), label: String(y) }))}
    />
  );
}

export function Year() {
  const Tab = TABS[useUi((s) => (s.route.section === "year" ? s.route.tab : "overview"))];
  return <Tab />;
}
