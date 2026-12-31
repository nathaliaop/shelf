"use client";

import { byShow } from "@/domain/groups";
import { byWarmth } from "@/domain/stats";
import type { MediaItem, Status } from "@/domain/types";
import { t } from "@/i18n";
import { Groups } from "@/features/shared/Groups";
import { useFilter, useItems, useToday } from "@/features/shared/hooks";
import { FindButton, Rows, SectionTitle, Toolbar } from "@/features/shared/TitleRow";
import { openDialog } from "@/store/uiStore";
import { Button } from "@/ui/Button";
import { Select } from "@/ui/Select";
import { EmptyPage } from "@/ui/marks";
import { MovieRow } from "./MovieRow";
import { SeriesRow } from "./SeriesRow";

const isAnime = (i: MediaItem): boolean => i.kind === "anime_tv" || i.kind === "anime_movie";
const ORDER: Record<Status, number> = { active: 0, queued: 1, finished: 2, dropped: 3 };

export function Anime() {
  const now = useToday();
  const items = useItems(isAnime);
  const [shown, setShown] = useFilter("watch-anime", ["all", "series", "movies"]);
  const sorted = [...items].sort((a, b) => ORDER[a.status] - ORDER[b.status] || byWarmth(a, b));
  const series = sorted.filter((i) => i.kind === "anime_tv");
  const movies = sorted.filter((i) => i.kind === "anime_movie");
  const showSeries = shown !== "movies" && series.length > 0;
  const showMovies = shown !== "series" && movies.length > 0;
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
      {showSeries && (
        <>
          {showMovies && byShow(series, now).length === 1 && <SectionTitle>{t().watch.series}</SectionTitle>}
          <Groups groups={byShow(series, now)}>{(item, i) => <SeriesRow key={item.id} item={item} index={i} />}</Groups>
        </>
      )}
      {showMovies && (
        <>
          {showSeries && <SectionTitle>{t().categories.movies}</SectionTitle>}
          <Rows>
            {movies.map((item, i) => (
              <MovieRow key={item.id} item={item} index={i} />
            ))}
          </Rows>
        </>
      )}
      {!showSeries && !showMovies && (
        <EmptyPage title={t().watch.animeEmptyTitle} action={<Button onClick={() => openDialog({ type: "add", category: "anime" })}>{t().watch.addAnime}</Button>}>
          {t().watch.animeEmpty}
        </EmptyPage>
      )}
    </>
  );
}
