"use client";

import { useState } from "react";
import { isCourse, isMovie, isSeries } from "@/domain/kinds";
import { finishRun, logUnits, startRun } from "@/domain/mutations";
import { canPin, isComing, isPinned, nextEpisode, nextLesson, progressOf, readyEpisodes, totalMins } from "@/domain/progress";
import { byWarmth } from "@/domain/stats";
import type { MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { errorText } from "@/i18n/errors";
import { describe, joined } from "@/features/shared/describe";
import { useFilter, useItems, useLibrary, useToday } from "@/features/shared/hooks";
import { ProgressLine } from "@/features/shared/ProgressLine";
import { Actions, Rows, SectionTitle, TitleRow, Toolbar } from "@/features/shared/TitleRow";
import { STANDALONE } from "@/services/capabilities";
import { applyDetails, fetchDetails } from "@/services/search";
import { editItem } from "@/store/shelfStore";
import { notify } from "@/store/toastStore";
import { goSection, openDialog } from "@/store/uiStore";
import { Button } from "@/ui/Button";
import { Select } from "@/ui/Select";
import { EmptyPage } from "@/ui/marks";
import { MovieRow } from "./MovieRow";
import { SeriesRow } from "./SeriesRow";

/** A finished show can come back with a new season. On AniList each season is a title of its own. */
const canGrow = (i: MediaItem): boolean => isSeries(i) && (i.status === "active" || (i.status === "finished" && i.source === "tmdb"));
export const activeSeries = (i: MediaItem): boolean => isSeries(i) && i.status === "active";

export function CourseRow({ item, index, canPin }: { item: MediaItem; index: number; canPin: boolean }) {
  const now = useToday();
  const lesson = nextLesson(item);
  return (
    <TitleRow item={item} index={index} canPin={canPin} tape="amber" meta={item.status === "active" ? joined(item.provider, lesson?.title && t().watch.nextLesson(lesson.title)) : describe(item)}>
      {item.status === "active" && <ProgressLine progress={progressOf(item)} mins={totalMins(item)} title={item.title} tone="blue" />}
      <Actions>
        {item.status === "active" && lesson && (
          <Button tone="sage" icon="check" onClick={() => editItem(item.id, logUnits(1, now))}>
            {t().watch.lesson(lesson.number)}
          </Button>
        )}
        {item.status === "active" && !lesson && (
          <Button tone="sage" icon="check" onClick={() => editItem(item.id, finishRun(now))}>
            {t().detail.finished.watch}
          </Button>
        )}
        {(item.status === "queued" || item.status === "dropped") && <Button onClick={() => editItem(item.id, startRun(now))}>{item.runs.length ? t().common.resume : t().watch.startCourse}</Button>}
      </Actions>
    </TitleRow>
  );
}

/** Movies on the watchlist can get a date, or have it moved. */
const canMove = (i: MediaItem): boolean => isMovie(i) && i.status === "queued";

function RefreshButton({ shows }: { shows: MediaItem[] }) {
  const [busy, setBusy] = useState(false);
  const { homeCountry } = useLibrary().settings;
  const linked = shows.filter((s) => s.externalId);
  if (STANDALONE || !linked.length) return null;
  const refresh = async (): Promise<void> => {
    setBusy(true);
    const results = await Promise.allSettled(
      linked.map(async (show) => {
        const details = await fetchDetails(show, homeCountry);
        if (details) editItem(show.id, applyDetails(details));
      }),
    );
    setBusy(false);
    const failed = results.find((r) => r.status === "rejected");
    notify(failed ? t().watch.refreshFailed(errorText(failed.reason)) : t().watch.refreshed);
  };
  return (
    <Button tone="plain" icon="refresh" disabled={busy} onClick={() => void refresh()}>
      {busy ? t().watch.checking : t().watch.refresh}
    </Button>
  );
}

/** Looks for new episodes and new dates. */
export function RefreshShows() {
  const growing = useItems(canGrow);
  const waiting = useItems(canMove);
  return <RefreshButton shows={[...growing, ...waiting]} />;
}

/** Pinned, favourites, then what can be watched tonight, then the soonest to air. */
export const inQueue =
  (now: string) =>
  (a: MediaItem, b: MediaItem): number =>
    Number(isPinned(b)) - Number(isPinned(a)) ||
    Number(b.favorite) - Number(a.favorite) ||
    Number(readyEpisodes(b, now).length > 0) - Number(readyEpisodes(a, now).length > 0) ||
    (nextEpisode(a)?.airDate ?? "").localeCompare(nextEpisode(b)?.airDate ?? "") ||
    byWarmth(a, b);

const COURSE_FILTERS = ["active", "queued", "finished", "all"] as const;
const courseLabel = (status: (typeof COURSE_FILTERS)[number]): string =>
  ({ active: t().watch.active, queued: t().watch.saved, finished: t().common.finished, all: t().common.all })[status];

export function UpNext() {
  const now = useToday();
  const shows = useItems(activeSeries);
  const waiting = useItems(canMove);
  const coming = waiting.filter((i) => isComing(i, now)).sort((a, b) => a.releaseDate!.localeCompare(b.releaseDate!));
  const courses = useItems(isCourse);
  const [view, setView] = useFilter("watch-next", ["shows", "courses"]);
  const [status, setStatus] = useFilter("courses", COURSE_FILTERS);
  const inStatus = (value: string): MediaItem[] => courses.filter((c) => value === "all" || c.status === value);
  const queue = [...shows].sort(inQueue(now));
  const shown = inStatus(status).sort(byWarmth);
  return (
    <>
      <Toolbar
        filters={
          <Select
            bare
            label={t().tabs.next}
            value={view}
            onChange={setView}
            options={[
              { value: "shows", label: t().watch.shows, count: shows.length },
              { value: "courses", label: t().categories.courses, count: inStatus("active").length },
            ]}
          />
        }
      >
        {view === "shows" ? (
          <RefreshShows />
        ) : (
          <Select narrow label={t().watch.courseStatus} value={status} onChange={setStatus} options={COURSE_FILTERS.map((value) => ({ value, label: courseLabel(value), count: inStatus(value).length }))} />
        )}
      </Toolbar>
      {view === "shows" ? (
        queue.length ? (
          <Rows>
            {queue.map((item, i) => (
              <SeriesRow key={item.id} item={item} index={i} canPin={canPin(queue, item)} />
            ))}
          </Rows>
        ) : (
          <EmptyPage title={t().watch.nextEmptyTitle} action={<Button onClick={() => goSection("watch", "tv")}>{t().watch.seeShows}</Button>}>
            {t().watch.nextEmpty}
          </EmptyPage>
        )
      ) : shown.length ? (
        <Rows>
          {shown.map((item, i) => (
            <CourseRow key={item.id} item={item} index={i} canPin={canPin(shown, item)} />
          ))}
        </Rows>
      ) : (
        <EmptyPage title={t().watch.coursesEmptyTitle} action={<Button onClick={() => openDialog({ type: "add", category: "courses" })}>{t().watch.addCourse}</Button>}>
          {t().watch.coursesEmpty}
        </EmptyPage>
      )}
      {view === "shows" && coming.length > 0 && (
        <>
          <SectionTitle>{t().watch.comingSoon}</SectionTitle>
          <Rows>
            {coming.map((item, i) => (
              <MovieRow key={item.id} item={item} index={i} />
            ))}
          </Rows>
        </>
      )}
    </>
  );
}
