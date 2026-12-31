"use client";

import { useState } from "react";
import { gapsOf, giveUpOn, type Gap } from "@/domain/gaps";
import { isIsoDate } from "@/domain/dates";
import { datedFinish } from "@/domain/mutations";
import type { MediaItem } from "@/domain/types";
import { useLibrary, useToday } from "@/features/shared/hooks";
import { t } from "@/i18n";
import { countryOptions } from "@/i18n/format";
import { editItem } from "@/store/shelfStore";
import { closeDialog, openItem } from "@/store/uiStore";
import { Select } from "@/ui/Select";
import { Sheet } from "@/ui/Sheet";
import { DlcCheck, useDlcsToCheck } from "./DlcCheck";
import css from "./Imports.module.css";

/** A year still being typed comes as 0002, 0020, 0202: only a day that can be is taken. */
const EARLIEST = "1950-01-01";

/** Drawn only when opened: a list may be long, and each country is a choice of its own. */
function GapList({ gap, items }: { gap: Gap; items: MediaItem[] }) {
  const [open, setOpen] = useState(false);
  const now = useToday();
  return (
    <details className={css.gap} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>
        {t().gaps[gap]} · {items.length}
      </summary>
      {open && (
        <ul>
          {items.map((i) => (
            <li key={i.id}>
              <button type="button" onClick={() => openItem(i.id)}>
                {i.title}
              </button>
              {gap === "date" && (
                <input
                  type="date"
                  aria-label={`${t().add.endedOn} ${i.title}`}
                  min={EARLIEST}
                  max={now}
                  onChange={(e) => {
                    const date = e.target.value;
                    if (isIsoDate(date) && date >= EARLIEST && date <= now) editItem(i.id, datedFinish(date, now));
                  }}
                />
              )}
              {gap === "country" && (
                <Select
                  bare
                  label={`${t().detail.country}: ${i.title}`}
                  value=""
                  onChange={(country) => editItem(i.id, (item) => ({ ...item, country }))}
                  options={[{ value: "", label: t().detail.country }, ...countryOptions("US")]}
                />
              )}
              <button type="button" className={css.unknown} aria-label={`${t().gaps.unknown}: ${i.title}`} onClick={() => editItem(i.id, giveUpOn(gap))}>
                {t().gaps.unknown}
              </button>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}

/** What nobody found, by what is missing. Read from the shelf itself, so it shrinks as things arrive. */
export function Gaps({ ids }: { ids?: Set<string> }) {
  const items = useLibrary().items.filter((i) => !ids || ids.has(i.id));
  return gapsOf(items).map((g) => <GapList key={g.gap} {...g} />);
}

export function GapsSheet() {
  const dlcs = useDlcsToCheck();
  const whole = gapsOf(useLibrary().items).length === 0 && !dlcs.games.length && !dlcs.looking;
  return (
    <Sheet title={t().gaps.title} onClose={closeDialog}>
      <p>{whole ? t().gaps.none : t().gaps.hint}</p>
      <Gaps />
      <DlcCheck {...dlcs} />
    </Sheet>
  );
}
