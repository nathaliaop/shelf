"use client";

import { yearOf } from "@/domain/dates";
import { LEISURE_BOOKS, isCourse, isGame, isManual, isSeries, mediumOf } from "@/domain/kinds";
import { aimsFor100, completion, currentRun, isCaughtUp, isComplete100, isPinned, nextEpisode, progressOf, readyEpisodes } from "@/domain/progress";
import { byWarmth, type YearStats } from "@/domain/stats";
import { sumMins } from "@/domain/time";
import type { MediaItem, Medium } from "@/domain/types";
import { t } from "@/i18n";
import { airingText, hours, progressLabel, shortDate } from "@/i18n/format";
import { joined } from "@/features/shared/describe";
import { useLibrary, useToday } from "@/features/shared/hooks";
import { Toolbar } from "@/features/shared/TitleRow";
import { openTab, openArchive, openDialog, openItem } from "@/store/uiStore";
import { Button } from "@/ui/Button";
import { cx } from "@/ui/cx";
import { EmptyPage } from "@/ui/marks";
import { Polaroid } from "@/ui/Polaroid";
import { Seal } from "@/ui/Seal";
import { MonthChart } from "./MonthChart";
import css from "./Overview.module.css";
import { useYearStats } from "./useYearStats";
import { YearPicker } from "./Year";

/** One thing to go back to from each shelf: something to read, to watch and to play. */
function usePicks(): { read?: MediaItem; watch?: MediaItem; play?: MediaItem } {
  const { items } = useLibrary();
  const now = useToday();
  const active = items.filter((i) => i.status === "active" && !i.later).sort(byWarmth);
  const shows = active.filter((i) => isSeries(i) && !isCaughtUp(i));
  const games = active.filter((i) => isGame(i) && !isComplete100(i));
  const closest = games.filter((g) => aimsFor100(g) && (completion(g)?.percent ?? 0) >= 80).sort((a, b) => (completion(b)?.percent ?? 0) - (completion(a)?.percent ?? 0));
  return {
    read: active.find((i) => mediumOf(i) === "read"),
    watch: shows.find(isPinned) ?? shows.find((s) => readyEpisodes(s, now).length > 0) ?? shows[0],
    play: games.find(isPinned) ?? closest[0] ?? games[0],
  };
}

/** For a past year, pick up to one finished highlight per medium (favourites first). */
function pastPick(stats: YearStats, medium: Medium): { item: MediaItem; date: string } | undefined {
  const list = stats.finished
    .filter((e) => !isCourse(e.item) && !isManual(e.item) && mediumOf(e.item) === medium)
    .sort((a, b) => Number(b.item.favorite) - Number(a.item.favorite) || Number(isComplete100(b.item)) - Number(isComplete100(a.item)) || b.date.localeCompare(a.date));
  return list[0];
}

function caption(item: MediaItem, now: string): string {
  if (isSeries(item)) {
    const next = nextEpisode(item);
    if (!next) return t().overview.caughtUp;
    return readyEpisodes(item, now).length ? t().overview.tonight(next.number) : airingText(item, now) || t().overview.waiting;
  }
  if (isGame(item)) {
    const c = completion(item);
    if (aimsFor100(item) && c?.total && (c.percent ?? 0) >= 80) return t().overview.left(c.total - c.done);
    return t().overview.stillGoing;
  }
  const progress = progressOf(item);
  if (progress && (progress.unit === "percent" || progress.unit === "minutes")) return progressLabel(progress);
  const done = currentRun(item)?.progress ?? 0;
  return t().overview[item.kind === "manga" ? "chapter" : "page"](done, item.totalUnits);
}

function SoFar({ stats, year }: { stats: YearStats; year: number }) {
  const { theater, people, watches } = stats.movies;
  const watched = sumMins(stats.months.watch);
  const kinds = stats.books.byKind.filter((k) => k.finished > 0);
  const company = people.find((p) => p.name.toLowerCase() !== "solo");
  return (
    <div className={css.sticky}>
      <h2>{t().overview.soFar(year)}</h2>
      {stats.books.finished > 0 && (
        <button type="button" onClick={() => openArchive({ kinds: LEISURE_BOOKS })}>
          {t().overview.booksRead(stats.books.finished)}
          {kinds.length > 1 && <small>{joined(...kinds.map((k) => `${k.finished} ${t().kinds[k.kind].toLowerCase()}`))}</small>}
        </button>
      )}
      {watched > 0 && (
        <button type="button" onClick={() => openTab("year", "stats")}>
          {t().overview.watched(hours(watched))}
          <small>{joined(watches > 0 && t().overview.movies(watches), stats.episodes.tv > 0 && t().overview.tvEpisodes(stats.episodes.tv), stats.episodes.anime > 0 && t().overview.animeEpisodes(stats.episodes.anime))}</small>
        </button>
      )}
      {stats.games.played > 0 && (
        <button type="button" onClick={() => openArchive({ category: "games" })}>
          {t().overview.played(stats.games.played, stats.games.finished)}
        </button>
      )}
      {theater > 0 && (
        <button type="button" onClick={() => openArchive({ location: "theater" })}>
          {t().overview.trips(theater, company ? company.name : null)}
        </button>
      )}
    </div>
  );
}

export function Overview() {
  const { items } = useLibrary();
  const now = useToday();
  const { year, stats } = useYearStats();
  const picks = usePicks();
  if (!items.length) {
    return (
      <EmptyPage title={t().overview.emptyTitle} action={<Button onClick={() => openDialog({ type: "add", category: "books" })}>{t().common.addTitle}</Button>}>
        {t().overview.empty}
      </EmptyPage>
    );
  }
  const perfect = stats.games.perfect.length;
  const past = year < yearOf(now);
  const slots: { slot: Medium; item: MediaItem; text: string }[] = past
    ? (["watch", "read", "play"] as const).flatMap((slot) => {
        const hit = pastPick(stats, slot);
        return hit ? [{ slot, item: hit.item, text: shortDate(hit.date) }] : [];
      })
    : (["watch", "read", "play"] as const).flatMap((slot) => {
        const item = picks[slot];
        return item ? [{ slot, item, text: caption(item, now) }] : [];
      });
  return (
    <>
      <Toolbar filters={<YearPicker />} />
      <div className={css.spread}>
        <div className={css.collage}>
          {slots.map(({ slot, item, text }, i) => (
            <Polaroid
              key={`${year}-${item.id}`}
              item={item}
              mixed
              index={i * 3}
              className={cx(css[slot])}
              onOpen={() => openItem(item.id)}
              caption={
                <>
                  <strong>{item.title}</strong>
                  {text}
                </>
              }
            />
          ))}
          <SoFar stats={stats} year={year} />
          {perfect > 0 && <Seal className={css.seal} value={perfect} label={t().overview.at100(perfect)} onOpen={() => openArchive({ perfect: true })} />}
        </div>
        <MonthChart stats={stats} year={year} />
      </div>
    </>
  );
}
