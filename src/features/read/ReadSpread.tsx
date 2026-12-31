"use client";

import { byWarmth } from "@/domain/stats";
import type { MediaItem } from "@/domain/types";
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
  const [going, paused] = [false, true].map((later) => list.filter((i) => BELONGS.reading(i) && i.later === later).sort(byWarmth)) as [MediaItem[], MediaItem[]];
  if (!items.length) return <Read />;
  return (
    <>
      {toolbar}
      <LookUpNote />
      {!list.length && <NothingToRead filtered manga={manga} />}
      {going.length > 0 && (
        <section>
          <ShelfTitle onOpen={() => openTab("read", "reading")}>{t().tabs.reading}</ShelfTitle>
          <Rows>
            {going.map((item, i) => (
              <ReadingRow key={item.id} item={item} index={i} />
            ))}
          </Rows>
        </section>
      )}
      <Shelves>
        <Shelf title={t().groups.paused} items={paused} onOpen={() => openTab("read", "reading")} />
        {(["want", "done"] as const).map((tab) => (
          <Shelf key={tab} title={t().tabs[tab]} items={glimpse(list.filter(BELONGS[tab]))} onOpen={() => openTab("read", tab)} />
        ))}
      </Shelves>
    </>
  );
}
