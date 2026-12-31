"use client";

import { quarterOf, yearOf } from "@/domain/dates";
import { categoryOf } from "@/domain/kinds";
import { planEntries, quarterOrder, type PlanEntry } from "@/domain/plan";
import { QUARTERS } from "@/domain/schema";
import type { Quarter } from "@/domain/types";
import { t } from "@/i18n";
import { platformName } from "@/i18n/format";
import { formatNames, joined } from "@/features/shared/describe";
import { useFilter, useLibrary, useToday } from "@/features/shared/hooks";
import { SectionTitle, Toolbar } from "@/features/shared/TitleRow";
import { openDialog, openItem, useUi } from "@/store/uiStore";
import { Button } from "@/ui/Button";
import { Select } from "@/ui/Select";
import { Cover } from "@/ui/Cover";
import { Icon } from "@/ui/Icon";
import { cx } from "@/ui/cx";
import { EmptyPage } from "@/ui/marks";
import { Kind } from "@/ui/Polaroid";
import css from "./Plan.module.css";
import { Together } from "./Together";
import { YearPicker } from "./Year";

/** Ticks on its own once the title is finished. Another quarter, or taking it off, is in the title itself. */
export function PlanRow({ entry }: { entry: PlanEntry }) {
  const { item, plan, done, movedTo } = entry;
  return (
    <li className={cx(css.row, movedTo !== null && css.moved)}>
      <button type="button" className={css.title} onClick={() => openItem(item.id)}>
        <span className={css.cover}>
          <Cover item={item} />
        </span>
        <span>
          <strong data-done={done || undefined}>{item.title}</strong>
          <small>
            <Kind item={item} />
            {joined(t().kinds[item.kind] !== t().add.types[categoryOf(item)] && t().kinds[item.kind], (item.platform && platformName(item.platform)) ?? (formatNames(item)), plan.rolledFrom && t().plan.from(plan.rolledFrom), movedTo && t().plan.to(movedTo))}
          </small>
        </span>
      </button>
      {done && (
        <span className={css.tick}>
          <Icon name="check" size={24} />
          <span className="visually-hidden">{t().common.finished}</span>
        </span>
      )}
    </li>
  );
}

export function Plan() {
  const library = useLibrary();
  const now = useToday();
  const year = useUi((s) => s.year);
  const [quarter, setQuarter] = useFilter<Quarter | "all">("year-plan", ["all", ...QUARTERS]);
  const entries = planEntries(library, year);
  const finished = entries.filter((e) => e.done).length;
  const left = entries.filter((e) => !e.done && !e.movedTo).length;
  const inQuarter = (q: Quarter): PlanEntry[] => entries.filter((e) => e.plan.quarter === q);
  const order = quarterOrder(year, now);
  const groups = order.filter((q) => (quarter === "all" ? inQuarter(q).length > 0 : q === quarter));
  const current = yearOf(now) === year ? quarterOf(now) : null;
  const add = (q: Quarter): void => openDialog({ type: "add", category: "books", plan: { year, quarter: q } });
  return (
    <>
      <Toolbar
        filters={<YearPicker planning />}
      >
        {entries.length > 0 && (
          <span>
            <span aria-hidden="true">
              ✓ {finished}/{entries.length}
            </span>
            <span className="visually-hidden">{t().plan.done(finished, entries.length)}</span>
          </span>
        )}
        <Select
          narrow
          label={t().plan.quarter}
          value={quarter}
          onChange={setQuarter}
          options={[{ value: "all", label: t().plan.wholeYear }, ...QUARTERS.map((value) => ({ value, label: t().quarters[value] }))]}
        />
      </Toolbar>
      {entries.length === 0 && (
        <EmptyPage title={t().plan.emptyTitle(year)} action={<Button onClick={() => add(current ?? "Q1")}>{t().plan.planTitle}</Button>}>
          {t().plan.empty}
        </EmptyPage>
      )}
      {entries.length > 0 && (
        <div className={css.quarters}>
          {groups.map((q) => (
            <section key={q}>
              <SectionTitle aside={q === current ? t().plan.now : undefined}>{t().plan.quarterYear(q, year)}</SectionTitle>
              <ul className={css.list}>
                {inQuarter(q).map((entry) => (
                  <PlanRow key={entry.plan.id} entry={entry} />
                ))}
              </ul>
              <Button tone="plain" icon="plus" className={css.add} onClick={() => add(q)}>
                {t().plan.addTo(t().quarters[q])}
              </Button>
            </section>
          ))}
        </div>
      )}
      {left > 0 && year <= yearOf(now) && (
        <Button tone="plain" className={css.rollOver} onClick={() => openDialog({ type: "rollover", year })}>
          {t().plan.rollOver}
        </Button>
      )}
      {year >= yearOf(now) && <Together />}
    </>
  );
}
