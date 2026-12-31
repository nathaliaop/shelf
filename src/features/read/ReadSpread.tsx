"use client";

import { canPin } from "@/domain/progress";
import { byWarmth } from "@/domain/stats";
import { t } from "@/i18n";
import { useItems } from "@/features/shared/hooks";
import { glimpse, Shelf, ShelfTitle, Shelves } from "@/features/shared/Shelf";
import { LookUpNote } from "@/features/quotes/LookUps";
import { Rows } from "@/features/shared/TitleRow";
import { openTab } from "@/store/uiStore";
import { BELONGS, isRead, NothingToRead, Read, ReadingRow, useReadFilters } from "./Read";

/** Every shelf of Read on one wide page. */
export function ReadSpread() {
  const items = useItems(isRead);
  const { list, toolbar, manga } = useReadFilters(items);
  const reading = list.filter(BELONGS.reading).sort(byWarmth);
  if (!items.length) return <Read />;
  return (
    <>
      {toolbar}
      <LookUpNote />
      {!list.length && <NothingToRead filtered manga={manga} />}
      {reading.length > 0 && (
        <section>
          <ShelfTitle onOpen={() => openTab("read", "reading")}>{t().tabs.reading}</ShelfTitle>
          <Rows>
            {reading.map((item, i) => (
              <ReadingRow key={item.id} item={item} index={i} canPin={canPin(reading, item)} />
            ))}
          </Rows>
        </section>
      )}
      <Shelves>
        {(["want", "done"] as const).map((tab) => (
          <Shelf key={tab} title={t().tabs[tab]} items={glimpse(list.filter(BELONGS[tab]))} onOpen={() => openTab("read", tab)} />
        ))}
      </Shelves>
    </>
  );
}
