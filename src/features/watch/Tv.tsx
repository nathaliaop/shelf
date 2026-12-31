"use client";

import { canPin } from "@/domain/progress";
import { byWarmth } from "@/domain/stats";
import type { MediaItem, Status } from "@/domain/types";
import { t } from "@/i18n";
import { useFilter, useItems } from "@/features/shared/hooks";
import { FindButton, Rows, Toolbar } from "@/features/shared/TitleRow";
import { openDialog } from "@/store/uiStore";
import { Button } from "@/ui/Button";
import { Select } from "@/ui/Select";
import { EmptyPage } from "@/ui/marks";
import { SeriesRow } from "./SeriesRow";

const isTv = (i: MediaItem): boolean => i.kind === "tv";
const SHOWN = ["all", "active", "queued", "finished", "dropped"] as const;
const shownLabel = (shown: (typeof SHOWN)[number]): string =>
  ({ all: t().common.all, active: t().watch.watching, queued: t().watch.watchlist, finished: t().watch.finishedShows, dropped: t().watch.putDownShows })[shown];
const ORDER: Record<Status, number> = { active: 0, queued: 1, finished: 2, dropped: 3 };

export function Tv() {
  const items = useItems(isTv);
  const [shown, setShown] = useFilter("watch-tv", SHOWN);
  const count = (value: string): number => items.filter((i) => value === "all" || i.status === value).length;
  const list = items.filter((i) => shown === "all" || i.status === shown).sort((a, b) => ORDER[a.status] - ORDER[b.status] || byWarmth(a, b));
  return (
    <>
      <Toolbar
        filters={<Select bare label={t().common.status} value={shown} onChange={setShown} options={SHOWN.map((value) => ({ value, label: shownLabel(value), count: count(value) })).filter((s) => s.value !== "dropped" || s.count > 0)} />}
      >
        <FindButton />
      </Toolbar>
      {list.length ? (
        <Rows>
          {list.map((item, i) => (
            <SeriesRow key={item.id} item={item} index={i} canPin={canPin(list, item)} />
          ))}
        </Rows>
      ) : (
        <EmptyPage title={t().watch.tvEmptyTitle} action={<Button onClick={() => openDialog({ type: "add", category: "tv" })}>{t().watch.addShow}</Button>}>
          {t().watch.tvEmpty}
        </EmptyPage>
      )}
    </>
  );
}
