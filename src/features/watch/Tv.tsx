"use client";

import { byShow } from "@/domain/groups";
import { byWarmth } from "@/domain/stats";
import type { MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { Groups } from "@/features/shared/Groups";
import { useFilter, useItems, useToday } from "@/features/shared/hooks";
import { FindButton, Toolbar } from "@/features/shared/TitleRow";
import { openDialog } from "@/store/uiStore";
import { Button } from "@/ui/Button";
import { Select } from "@/ui/Select";
import { EmptyPage } from "@/ui/marks";
import { SeriesRow } from "./SeriesRow";

const isTv = (i: MediaItem): boolean => i.kind === "tv";
const SHOWN = ["all", "active", "queued", "finished", "dropped"] as const;
const shownLabel = (shown: (typeof SHOWN)[number]): string =>
  ({ all: t().common.all, active: t().watch.watching, queued: t().watch.watchlist, finished: t().watch.finishedShows, dropped: t().watch.putDownShows })[shown];

export function Tv() {
  const now = useToday();
  const items = useItems(isTv);
  const [shown, setShown] = useFilter("watch-tv", SHOWN);
  const count = (value: string): number => items.filter((i) => value === "all" || i.status === value).length;
  const list = items.filter((i) => shown === "all" || i.status === shown).sort(byWarmth);
  return (
    <>
      <Toolbar
        filters={<Select bare label={t().common.status} value={shown} onChange={setShown} options={SHOWN.map((value) => ({ value, label: shownLabel(value), count: count(value) })).filter((s) => s.value !== "dropped" || s.count > 0)} />}
      >
        <FindButton />
      </Toolbar>
      {list.length ? (
        <Groups groups={byShow(list, now)}>{(item, i) => <SeriesRow key={item.id} item={item} index={i} />}</Groups>
      ) : (
        <EmptyPage title={t().watch.tvEmptyTitle} action={<Button onClick={() => openDialog({ type: "add", category: "tv" })}>{t().watch.addShow}</Button>}>
          {t().watch.tvEmpty}
        </EmptyPage>
      )}
    </>
  );
}
