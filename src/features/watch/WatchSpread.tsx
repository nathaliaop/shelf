"use client";

import { isPaused } from "@/domain/groups";
import { isCourse, isSeries } from "@/domain/kinds";
import { byWarmth } from "@/domain/stats";
import { episodeCode, nextEpisode, outDate } from "@/domain/progress";
import type { MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { airingText, comesOut } from "@/i18n/format";
import { useItems, useToday } from "@/features/shared/hooks";
import { TONIGHT } from "@/features/shared/FewRows";
import { glimpse, roomBeside, Shelf, ShelfTitle, Shelves } from "@/features/shared/Shelf";
import { FindButton, Rows, Toolbar } from "@/features/shared/TitleRow";
import { go, openTab } from "@/store/uiStore";
import { usePremieres } from "./Premieres";
import { SeriesRow } from "./SeriesRow";
import { isWatched, activeSeries, awaited, CourseRow, inQueue, RefreshShows, UpNext } from "./UpNext";

/** The episode a paused show goes on from. */
const leftAt = (item: MediaItem): string => {
  const next = nextEpisode(item);
  return next ? t().common.next(episodeCode(next)) : "";
};

/** Every shelf of Watch on one wide page. */
export function WatchSpread() {
  const now = useToday();
  const items = useItems(isWatched);
  const queue = items.filter(activeSeries(now)).sort(inQueue(now));
  const paused = items.filter((i) => isSeries(i) && isPaused(i)).sort(byWarmth);
  const courses = items.filter(isCourse);
  const studying = courses.filter((c) => c.status === "active");
  const movies = items.filter((i) => i.kind === "movie");
  const waiting = awaited(items, now);
  const above = [...queue, ...waiting, ...paused];
  const premieres = usePremieres();
  const openShows = (): void => go({ section: "watch", tab: "next" }, "shows");
  const openCourses = (): void => go({ section: "watch", tab: "next" }, "courses");
  if (!items.length) return <UpNext />;
  return (
    <>
      <Toolbar>
        <FindButton />
      </Toolbar>
      {queue.length > 0 && (
        <section>
          <ShelfTitle onOpen={openShows} aside={<RefreshShows />}>
            {t().tabs.next}
          </ShelfTitle>
          <Rows>
            {queue.slice(0, TONIGHT).map((item, i) => (
              <SeriesRow key={item.id} item={item} index={i} />
            ))}
          </Rows>
        </section>
      )}
      <Shelves>
        <Shelf title={t().watch.nextEpisodes} items={waiting} onOpen={openShows} note={(i) => airingText(i, now)} />
        <Shelf title={t().watch.premieres} items={[...premieres.mine, ...premieres.others].slice(0, roomBeside(waiting.length))} onOpen={() => go({ section: "watch", tab: "movies" }, "premieres")} onPick={premieres.pick} note={(i) => comesOut(outDate(i), now)} />
        <Shelf title={t().groups.pausedShows} items={paused} onOpen={openShows} note={leftAt} />
        <Shelf title={t().tabs.tv} items={glimpse(items.filter((i) => i.kind === "tv"), above)} onOpen={() => openTab("watch", "tv")} />
        <Shelf title={t().tabs.anime} items={glimpse(items.filter((i) => i.kind === "anime_tv" || i.kind === "anime_movie"), above)} onOpen={() => openTab("watch", "anime")} />
        <Shelf title={t().tabs.movies} items={glimpse(movies.filter((i) => !premieres.mine.includes(i)))} onOpen={() => openTab("watch", "movies")} />
        {!studying.length && <Shelf title={t().categories.courses} items={glimpse(courses)} onOpen={openCourses} />}
      </Shelves>
      {studying.length > 0 && (
        <section>
          <ShelfTitle onOpen={openCourses}>{t().categories.courses}</ShelfTitle>
          <Rows>
            {studying.map((item, i) => (
              <CourseRow key={item.id} item={item} index={i} />
            ))}
          </Rows>
        </section>
      )}
    </>
  );
}
