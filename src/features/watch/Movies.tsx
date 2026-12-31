"use client";

import { byYear } from "@/domain/groups";
import { today } from "@/domain/dates";
import { isComing, isPinned, lastFinished, outDate } from "@/domain/progress";
import { byWarmth } from "@/domain/stats";
import type { MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { Groups } from "@/features/shared/Groups";
import { useFilter, useItems, useToday } from "@/features/shared/hooks";
import { isWith, withOptions } from "@/features/shared/withFilter";
import { FindButton, Toolbar } from "@/features/shared/TitleRow";
import { openDialog } from "@/store/uiStore";
import { Button } from "@/ui/Button";
import { Select } from "@/ui/Select";
import { EmptyPage } from "@/ui/marks";
import { MovieRow } from "./MovieRow";
import { Premieres } from "./Premieres";

const isFilm = (i: MediaItem): boolean => i.kind === "movie";
const KEEP: Record<"watched" | "watchlist" | "premieres" | "favorites" | "dropped", (i: MediaItem) => boolean> = {
  watched: (i) => lastFinished(i) !== null,
  watchlist: (i) => lastFinished(i) === null && i.status !== "dropped",
  premieres: (i) => isComing(i, today()),
  favorites: (i) => i.favorite,
  dropped: (i) => lastFinished(i) === null && i.status === "dropped",
};
type Shown = keyof typeof KEEP;
const SHOWN = Object.keys(KEEP) as Shown[];
const PLACES = ["all", "theater", "home"] as const;
const shownLabel = (shown: Shown): string => (shown === "favorites" ? t().common.favorites : shown === "dropped" ? t().common.putDown : t().watch[shown]);

const seenAt = (i: MediaItem, place: string): boolean => place === "all" || i.runs.some((r) => r.finishedAt && r.location === place);

export function Movies() {
  const items = useItems(isFilm);
  const [shown, setShown] = useFilter<Shown>("watch-movies", SHOWN);
  const people = withOptions(items.filter(KEEP[shown]));
  const places = shown === "watchlist" || shown === "dropped" ? (["all"] as const) : PLACES;
  const [place, setPlace] = useFilter<string>("movie-place", [...places, ...people.map((p) => p.value)]);
  const now = useToday();
  const list = items
    .filter(KEEP[shown])
    .filter((i) => isWith(i, place) ?? seenAt(i, place))
    .sort(
      (a, b) =>
        (lastFinished(b) ?? "").localeCompare(lastFinished(a) ?? "") ||
        Number(isPinned(b)) - Number(isPinned(a)) ||
        Number(isComing(b, now)) - Number(isComing(a, now)) ||
        (isComing(a, now) && isComing(b, now) ? outDate(a).localeCompare(outDate(b)) : 0) ||
        byWarmth(a, b),
    );
  return (
    <>
      <Toolbar
        filters={
          <Select
            bare
            label={t().categories.movies}
            value={shown}
            onChange={setShown}
            options={SHOWN.map((value) => ({ value, label: shownLabel(value), count: items.filter(KEEP[value]).length })).filter((o) => o.value !== "dropped" || o.count > 0 || o.value === shown)}
          />
        }
      >
        <FindButton />
        {shown !== "premieres" && places.length + people.length > 1 && <Select narrow label={t().common.where} value={place} onChange={setPlace} options={[...places.map((value) => ({ value: value as string, label: value === "all" ? (shown === "watchlist" ? t().common.all : t().watch.theaterAndHome) : t().common[value], count: items.filter((i) => KEEP[shown](i) && seenAt(i, value)).length })), ...people]} />}
      </Toolbar>
      {shown === "premieres" ? (
        <Premieres />
      ) : list.length ? (
        <Groups groups={shown === "watched" ? byYear(list, lastFinished) : [{ name: "watchlist", items: list }]}>{(item, i) => <MovieRow key={item.id} item={item} index={i} />}</Groups>
      ) : (
        <EmptyPage title={t().watch.moviesEmptyTitle} action={<Button onClick={() => openDialog({ type: "add", category: "movies" })}>{t().watch.addMovie}</Button>}>
          {t().watch.moviesEmpty}
        </EmptyPage>
      )}
    </>
  );
}
