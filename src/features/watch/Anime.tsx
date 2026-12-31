"use client";

import { byShow, type Group } from "@/domain/groups";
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
import { MovieRow } from "./MovieRow";
import { SeriesRow } from "./SeriesRow";

const isAnime = (i: MediaItem): boolean => i.kind === "anime_tv" || i.kind === "anime_movie";

function animeGroups(items: MediaItem[], now: string): Group[] {
  const showGroups = byShow(items, now);
  const byName = new Map(showGroups.map((g) => [g.name, g.items]));
  const finished = byName.get("finishedShows") ?? [];
  const favorites = finished.filter((i) => i.favorite);
  const restFinished = finished.filter((i) => !i.favorite);
  const ordered: Group[] = [
    { name: "watching", items: byName.get("watching") ?? [] },
    { name: "returning", items: byName.get("returning") ?? [] },
    { name: "pausedShows", items: byName.get("pausedShows") ?? [] },
    { name: "favorites", items: favorites },
    { name: "finishedShows", items: restFinished },
    { name: "watchlist", items: byName.get("watchlist") ?? [] },
    { name: "droppedShows", items: byName.get("droppedShows") ?? [] },
  ];
  return ordered.filter((g) => g.items.length > 0);
}

export function Anime() {
  const now = useToday();
  const items = useItems(isAnime);
  const [shown, setShown] = useFilter("watch-anime", ["all", "series", "movies"]);
  const sorted = [...items].sort(byWarmth);
  const series = sorted.filter((i) => i.kind === "anime_tv");
  const movies = sorted.filter((i) => i.kind === "anime_movie");
  const visible = shown === "series" ? series : shown === "movies" ? movies : sorted;
  const groups = animeGroups(visible, now);
  return (
    <>
      <Toolbar
        filters={
          <Select
            bare
            label={t().categories.anime}
            value={shown}
            onChange={setShown}
            options={[
              { value: "all", label: t().common.all, count: items.length },
              { value: "series", label: t().watch.series, count: series.length },
              { value: "movies", label: t().categories.movies, count: movies.length },
            ]}
          />
        }
      >
        <FindButton />
      </Toolbar>
      {groups.length > 0 ? (
        <Groups groups={groups}>{(item, i) => (item.kind === "anime_movie" ? <MovieRow key={item.id} item={item} index={i} /> : <SeriesRow key={item.id} item={item} index={i} />)}</Groups>
      ) : (
        <EmptyPage title={t().watch.animeEmptyTitle} action={<Button onClick={() => openDialog({ type: "add", category: "anime" })}>{t().watch.addAnime}</Button>}>
          {t().watch.animeEmpty}
        </EmptyPage>
      )}
    </>
  );
}
