"use client";

import { byMonth, finishedIn } from "@/domain/archive";
import { quarterOf, yearOf } from "@/domain/dates";
import { planEntries, quarterOrder } from "@/domain/plan";
import { t } from "@/i18n";
import { shortDate } from "@/i18n/format";
import { useLibrary, useToday } from "@/features/shared/hooks";
import { Shelf, ShelfTitle, Shelves } from "@/features/shared/Shelf";
import { SectionTitle } from "@/features/shared/TitleRow";
import { openTab, openArchive, openDialog } from "@/store/uiStore";
import { Button } from "@/ui/Button";
import { OriginsCard } from "./OriginsCard";
import { Overview } from "./Overview";
import { PlanRow } from "./Plan";
import plan from "./Plan.module.css";
import { Together } from "./Together";
import { TimeCard } from "./Stats";
import css from "./YearSpread.module.css";
import { useYearStats } from "./useYearStats";

/** The whole year on one wide page: what it was, what is planned, what was finished and what it adds up to. */
export function YearSpread() {
  const library = useLibrary();
  const now = useToday();
  const { year, stats: numbers } = useYearStats();
  if (!library.items.length) return <Overview />;
  const entries = planEntries(library, year);
  const quarters = quarterOrder(year, now)
    .map((quarter) => ({ quarter, entries: entries.filter((e) => e.plan.quarter === quarter) }))
    .filter((q) => q.entries.length > 0)
    .slice(0, 2);
  const finished = byMonth(finishedIn(library, year)).flatMap((m) => m.entries);
  const dates = new Map([...finished].reverse().map((e) => [e.item.id, e.date]));
  return (
    <>
      <Overview />
      <section>
        {(quarters.length > 0 || year >= yearOf(now)) && <ShelfTitle onOpen={() => openTab("year", "plan")}>{t().tabs.plan}</ShelfTitle>}
        {!quarters.length && year >= yearOf(now) && (
          <>
            <p>{t().plan.empty}</p>
            <Button tone="plain" icon="plus" className={plan.add} onClick={() => openDialog({ type: "add", category: "books", plan: { year, quarter: year === yearOf(now) ? quarterOf(now) : "Q1" } })}>
              {t().plan.planTitle}
            </Button>
          </>
        )}
        {quarters.length > 0 && (
          <div className={plan.quarters}>
            {quarters.map((q) => (
              <section key={q.quarter}>
                <SectionTitle aside={year === yearOf(now) && q.quarter === quarterOf(now) ? t().plan.now : undefined}>{t().plan.quarterYear(q.quarter, year)}</SectionTitle>
                <ul className={plan.list}>
                  {q.entries.map((entry) => (
                    <PlanRow key={entry.plan.id} entry={entry} />
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </section>
      {year >= yearOf(now) && <Together />}
      <Shelves>
        <Shelf mixed title={t().tabs.archive} items={[...new Set(finished.map((e) => e.item))]} note={(i) => shortDate(dates.get(i.id)!)} onOpen={() => openArchive({})} />
      </Shelves>
      {numbers.totalMins > 0 && (
        <section>
          <ShelfTitle onOpen={() => openTab("year", "stats")}>{t().tabs.stats}</ShelfTitle>
          <div className={css.pair}>
            <TimeCard />
            <OriginsCard finished={numbers.finished} />
          </div>
        </section>
      )}
    </>
  );
}
