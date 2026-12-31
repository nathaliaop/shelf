"use client";

import { useState } from "react";
import { isCourse, isMovie, isSeries, mediumOf } from "@/domain/kinds";
import { finishRun, logUnits, startRun } from "@/domain/mutations";
import { canPin, isCaughtUp, isComing, isPinned, nextEpisode, nextLesson, progressOf, readyEpisodes, totalMins } from "@/domain/progress";
import { byWarmth } from "@/domain/stats";
import type { MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { errorText } from "@/i18n/errors";
import { describe, joined } from "@/features/shared/describe";
import { FewRows } from "@/features/shared/FewRows";
import { useFilter, useItems, useToday } from "@/features/shared/hooks";
import { ProgressLine } from "@/features/shared/ProgressLine";
import { Actions, FindButton, Rows, SectionTitle, TitleRow, Toolbar } from "@/features/shared/TitleRow";
import { STANDALONE } from "@/services/capabilities";
import { askNews, hasNews } from "@/services/news";
import { useSync } from "@/services/sync/engine";
import { editItem } from "@/store/shelfStore";
import { notify } from "@/store/toastStore";
import { goSection, openDialog } from "@/store/uiStore";
import { Button } from "@/ui/Button";
import { Select } from "@/ui/Select";
import { EmptyPage } from "@/ui/marks";
import { MovieRow } from "./MovieRow";
import { SeriesRow } from "./SeriesRow";
import css from "./UpNext.module.css";

export const activeSeries = (i: MediaItem): boolean => isSeries(i) && i.status === "active" && !i.later && !isCaughtUp(i);
const forLater = (i: MediaItem): boolean => isSeries(i) && i.status === "active" && i.later;

export function CourseRow({ item, index, canPin }: { item: MediaItem; index: number; canPin: boolean }) {
  const now = useToday();
  const lesson = nextLesson(item);
  return (
    <TitleRow item={item} index={index} canPin={canPin} meta={item.status === "active" ? joined(item.provider, lesson?.title && t().watch.nextLesson(lesson.title)) : describe(item)}>
      {item.status === "active" && <ProgressLine progress={progressOf(item)} mins={totalMins(item)} title={item.title} />}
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

/** Looks for new episodes and new dates. With a login it happens by itself every day, so there is nothing to press. */
export function RefreshShows() {
  const [busy, setBusy] = useState(false);
  const alone = useSync((s) => s.state === "off");
  const shows = useItems(hasNews);
  if (STANDALONE || !alone || !shows.length) return null;
  const refresh = async (): Promise<void> => {
    setBusy(true);
    const results = await Promise.allSettled(shows.map(askNews));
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

/** Pinned, favourites, then what can be watched tonight, then the soonest to air. */
export const inQueue =
  (now: string) =>
  (a: MediaItem, b: MediaItem): number =>
    Number(isPinned(b)) - Number(isPinned(a)) ||
    Number(b.favorite) - Number(a.favorite) ||
    Number(readyEpisodes(b, now).length > 0) - Number(readyEpisodes(a, now).length > 0) ||
    (nextEpisode(a)?.airDate ?? "").localeCompare(nextEpisode(b)?.airDate ?? "") ||
    byWarmth(a, b);

export const isWatched = (i: MediaItem): boolean => mediumOf(i) === "watch";

const COURSE_FILTERS = ["active", "queued", "finished", "all"] as const;
const courseLabel = (status: (typeof COURSE_FILTERS)[number]): string =>
  ({ active: t().watch.active, queued: t().watch.saved, finished: t().common.finished, all: t().common.all })[status];

export function UpNext() {
  const now = useToday();
  const shows = useItems(activeSeries);
  const later = useItems(forLater).sort(byWarmth);
  const coming = useItems(isMovie).filter((i) => isComing(i, now)).sort((a, b) => a.releaseDate!.localeCompare(b.releaseDate!));
  const courses = useItems(isCourse);
  const none = !useItems(isSeries).length;
  const any = useItems(isWatched).length > 0;
  const [view, setView] = useFilter("watch-next", ["shows", "courses"]);
  const [status, setStatus] = useFilter("courses", COURSE_FILTERS);
  const inStatus = (value: string): MediaItem[] => courses.filter((c) => value === "all" || c.status === value);
  const queue = [...shows].sort(inQueue(now));
  const shown = inStatus(status).sort(byWarmth);
  return (
    <>
      {any && <Toolbar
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
        <FindButton />
        {view === "shows" ? (
          <RefreshShows />
        ) : (
          <Select narrow label={t().watch.courseStatus} value={status} onChange={setStatus} options={COURSE_FILTERS.map((value) => ({ value, label: courseLabel(value), count: inStatus(value).length }))} />
        )}
      </Toolbar>}
      {view === "shows" ? (
        queue.length ? (
          <FewRows items={queue}>{(item, i) => <SeriesRow key={item.id} item={item} index={i} canPin={canPin(queue, item)} />}</FewRows>
        ) : (
          <EmptyPage title={t().watch.nextEmptyTitle} action={none ? <Button onClick={() => openDialog({ type: "add", category: "tv" })}>{t().watch.addShow}</Button> : <Button onClick={() => goSection("watch", "tv")}>{t().watch.seeShows}</Button>}>
            {none ? t().watch.nextNone : t().watch.nextEmpty}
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
          <FewRows items={coming} most={3}>
            {(item, i) => <MovieRow key={item.id} item={item} index={i} />}
          </FewRows>
        </>
      )}
      {view === "shows" && later.length > 0 && (
        <details className={css.later}>
          <summary>{t().watch.forLater(later.length)}</summary>
          <Rows>
            {later.map((item, i) => (
              <SeriesRow key={item.id} item={item} index={i} canPin={false} />
            ))}
          </Rows>
        </details>
      )}
    </>
  );
}
