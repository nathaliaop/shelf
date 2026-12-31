"use client";

import { isCourse, mediumOf } from "@/domain/kinds";
import { canPin, isComing } from "@/domain/progress";
import type { MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { comesOut } from "@/i18n/format";
import { useItems, useToday } from "@/features/shared/hooks";
import { TONIGHT } from "@/features/shared/FewRows";
import { glimpse, Shelf, ShelfTitle, Shelves } from "@/features/shared/Shelf";
import { FindButton, Rows, Toolbar } from "@/features/shared/TitleRow";
import { go, goSection } from "@/store/uiStore";
import { SeriesRow } from "./SeriesRow";
import { activeSeries, CourseRow, inQueue, RefreshShows, UpNext } from "./UpNext";

const isWatched = (i: MediaItem): boolean => mediumOf(i) === "watch";
/** Every shelf of Watch on one wide page. */
export function WatchSpread() {
  const now = useToday();
  const items = useItems(isWatched);
  const queue = items.filter(activeSeries).sort(inQueue(now));
  const courses = items.filter(isCourse);
  const studying = courses.filter((c) => c.status === "active");
  const movies = items.filter((i) => i.kind === "movie");
  const coming = movies.filter((i) => isComing(i, now)).sort((a, b) => a.releaseDate!.localeCompare(b.releaseDate!));
  const openCourses = (): void => go({ section: "watch", tab: "next" }, "courses");
  if (!items.length) return <UpNext />;
  return (
    <>
      <Toolbar>
        <FindButton />
      </Toolbar>
      {queue.length > 0 && (
        <section>
          <ShelfTitle onOpen={() => go({ section: "watch", tab: "next" }, "shows")} aside={<RefreshShows />}>
            {t().tabs.next}
          </ShelfTitle>
          <Rows>
            {queue.slice(0, TONIGHT).map((item, i) => (
              <SeriesRow key={item.id} item={item} index={i} canPin={canPin(queue, item)} />
            ))}
          </Rows>
        </section>
      )}
      <Shelves>
        <Shelf title={t().tabs.tv} items={glimpse(items.filter((i) => i.kind === "tv"), queue)} onOpen={() => goSection("watch", "tv")} />
        <Shelf title={t().tabs.anime} items={glimpse(items.filter((i) => i.kind === "anime_tv" || i.kind === "anime_movie"), queue)} onOpen={() => goSection("watch", "anime")} />
        <Shelf
          title={t().tabs.movies}
          items={[...coming, ...glimpse(movies.filter((i) => !coming.includes(i)))]}
          onOpen={() => goSection("watch", "movies")}
          {...(coming.length ? { note: (i: MediaItem) => (isComing(i, now) ? comesOut(i.releaseDate!, now) : i.creator) } : {})}
        />
        {!studying.length && <Shelf title={t().categories.courses} items={glimpse(courses)} onOpen={openCourses} />}
      </Shelves>
      {studying.length > 0 && (
        <section>
          <ShelfTitle onOpen={openCourses}>{t().categories.courses}</ShelfTitle>
          <Rows>
            {studying.map((item, i) => (
              <CourseRow key={item.id} item={item} index={i} canPin={canPin(studying, item)} />
            ))}
          </Rows>
        </section>
      )}
    </>
  );
}
