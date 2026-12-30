import { yearOf } from "@/domain/dates";
import { comingQuarters, movedTo } from "@/domain/plan";
import type { MediaItem, PlanItem } from "@/domain/types";
import { useLibrary, useToday } from "@/features/shared/hooks";
import { t } from "@/i18n";
import { movePlan } from "@/store/shelfStore";
import { useUi } from "@/store/uiStore";
import { Select } from "@/ui/Select";

type When = Pick<PlanItem, "year" | "quarter">;
const keyOf = ({ year, quarter }: When): string => `${year}-${quarter}`;

/** When you mean to get to it. "Anytime" is simply not being on the plan. */
export function PlanLine({ item }: { item: MediaItem }) {
  const now = useToday();
  const selected = useUi((s) => s.year);
  const all = useLibrary().plan;
  // One that went on to another year is only a memory of the old one.
  const plans = all.filter((p) => p.itemId === item.id && !movedTo(p, item, all));
  // The year on screen first: its plan is where this was opened from.
  const plan = plans.find((p) => p.year === selected) ?? plans.find((p) => p.year >= yearOf(now));
  if (!plan && item.status === "finished") return null;
  const coming: When[] = comingQuarters(now);
  const quarters = plan && !coming.some((q) => keyOf(q) === keyOf(plan)) ? [plan, ...coming] : coming;
  return (
    <Select
      quiet
      label={t().tabs.plan}
      value={plan ? keyOf(plan) : "anytime"}
      options={[{ value: "anytime", label: t().plan.anytime }, ...quarters.map((q) => ({ value: keyOf(q), label: t().plan.quarterYear(q.quarter, q.year) }))]}
      onChange={(key) => movePlan(item.id, plan, quarters.find((q) => keyOf(q) === key) ?? null)}
    />
  );
}
