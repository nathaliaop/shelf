"use client";

import { gapsOf } from "@/domain/gaps";
import { useLibrary } from "@/features/shared/hooks";
import { t } from "@/i18n";
import { closeDialog, openItem } from "@/store/uiStore";
import { Sheet } from "@/ui/Sheet";
import css from "./Imports.module.css";

/** What nobody found, by what is missing. Read from the shelf itself, so it shrinks as things arrive. */
export function Gaps({ ids }: { ids?: Set<string> }) {
  const items = useLibrary().items.filter((i) => !ids || ids.has(i.id));
  return gapsOf(items).map(({ gap, items }) => (
    <details key={gap} className={css.gap}>
      <summary>
        {t().gaps[gap]} · {items.length}
      </summary>
      <ul>
        {items.map((i) => (
          <li key={i.id}>
            <button type="button" onClick={() => openItem(i.id)}>
              {i.title}
            </button>
          </li>
        ))}
      </ul>
    </details>
  ));
}

export function GapsSheet() {
  const whole = gapsOf(useLibrary().items).length === 0;
  return (
    <Sheet title={t().gaps.title} onClose={closeDialog}>
      <p>{whole ? t().gaps.none : t().gaps.hint}</p>
      <Gaps />
    </Sheet>
  );
}
