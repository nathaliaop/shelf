"use client";

import { canPin, isComing, isPinned, lastFinished } from "@/domain/progress";
import { byWarmth } from "@/domain/stats";
import type { MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { useFilter, useItems, useToday } from "@/features/shared/hooks";
import { FindButton, Rows, Toolbar } from "@/features/shared/TitleRow";
import { openDialog } from "@/store/uiStore";
import { Button } from "@/ui/Button";
import { Select } from "@/ui/Select";
import { EmptyPage } from "@/ui/marks";
import { MovieRow } from "./MovieRow";

const isFilm = (i: MediaItem): boolean => i.kind === "movie";
const KEEP: Record<"watched" | "watchlist" | "favorites", (i: MediaItem) => boolean> = {
  watched: (i) => lastFinished(i) !== null,
  watchlist: (i) => lastFinished(i) === null && i.status !== "dropped",
  favorites: (i) => i.favorite,
};
type Shown = keyof typeof KEEP;
const SHOWN = Object.keys(KEEP) as Shown[];
const PLACES = ["all", "theater", "home"] as const;
const shownLabel = (shown: Shown): string => (shown === "favorites" ? t().common.favorites : t().watch[shown]);

const seenAt = (i: MediaItem, place: (typeof PLACES)[number]): boolean => place === "all" || i.runs.some((r) => r.finishedAt && r.location === place);

export function Movies() {
  const items = useItems(isFilm);
  const [shown, setShown] = useFilter<Shown>("watch-movies", SHOWN);
  const [place, setPlace] = useFilter("movie-place", PLACES);
  const now = useToday();
  const list = items
    .filter(KEEP[shown])
    .filter((i) => shown === "watchlist" || seenAt(i, place))
    .sort((a, b) => (lastFinished(b) ?? "").localeCompare(lastFinished(a) ?? "") || Number(isPinned(b)) - Number(isPinned(a)) || Number(isComing(a, now)) - Number(isComing(b, now)) || byWarmth(a, b));
  return (
    <>
      <Toolbar filters={<Select bare label={t().categories.movies} value={shown} onChange={setShown} options={SHOWN.map((value) => ({ value, label: shownLabel(value), count: items.filter(KEEP[value]).length }))} />}>
        <FindButton />
        {shown !== "watchlist" && <Select narrow label={t().common.where} value={place} onChange={setPlace} options={PLACES.map((value) => ({ value, label: value === "all" ? t().watch.theaterAndHome : t().common[value], count: items.filter((i) => KEEP[shown](i) && seenAt(i, value)).length }))} />}
      </Toolbar>
      {list.length ? (
        <Rows>
          {list.map((item, i) => (
            <MovieRow key={item.id} item={item} index={i} canPin={canPin(list, item)} />
          ))}
        </Rows>
      ) : (
        <EmptyPage title={t().watch.moviesEmptyTitle} action={<Button onClick={() => openDialog({ type: "add", category: "movies" })}>{t().watch.addMovie}</Button>}>
          {t().watch.moviesEmpty}
        </EmptyPage>
      )}
    </>
  );
}
