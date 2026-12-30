"use client";

import { useState } from "react";
import { planEntries, type RollChoice } from "@/domain/plan";
import { t } from "@/i18n";
import { useLibrary } from "@/features/shared/hooks";
import { rollYear } from "@/store/shelfStore";
import { closeDialog } from "@/store/uiStore";
import { Button } from "@/ui/Button";
import { Filters } from "@/ui/controls";
import { Sheet } from "@/ui/Sheet";
import css from "./RollOverSheet.module.css";

export function RollOverSheet({ year }: { year: number }) {
  const library = useLibrary();
  const left = planEntries(library, year).filter((e) => !e.done && !e.movedTo);
  const [choices, setChoices] = useState<Record<string, RollChoice>>(() => Object.fromEntries(left.map((e) => [e.plan.id, "Q1"])));
  return (
    <Sheet title={t().plan.rollTitle(year)} onClose={closeDialog}>
      <p>{t().plan.rollIntro}</p>
      <ul className={css.list}>
        {left.map(({ plan, item }) => (
          <li key={plan.id}>
            <strong>{item.title}</strong>
            <Filters
              label={t().plan.whereGoes(item.title)}
              value={choices[plan.id] ?? "Q1"}
              onChange={(choice) => setChoices({ ...choices, [plan.id]: choice })}
              options={[
                { value: "Q1", label: t().plan.quarterYear("Q1", year + 1) },
                { value: "drop", label: t().plan.anytime },
              ]}
            />
          </li>
        ))}
      </ul>
      <Button
        disabled={!left.length}
        onClick={() => {
          rollYear(year, choices);
          closeDialog();
        }}
      >
        {t().plan.rollOver}
      </Button>
    </Sheet>
  );
}
