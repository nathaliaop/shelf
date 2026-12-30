"use client";

import { LEISURE_BOOKS, isGame, isSeries, mediumOf } from "@/domain/kinds";
import { aimsFor100, completion, currentRun, isComplete100, isPinned, nextEpisode, readyEpisodes, progressOf } from "@/domain/progress";
import { byWarmth, type YearStats } from "@/domain/stats";
import { sumMins } from "@/domain/time";
import type { MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { airingText, hours, progressLabel } from "@/i18n/format";
import { useLibrary, useToday } from "@/features/shared/hooks";
import { Toolbar } from "@/features/shared/TitleRow";
import { goSection, openArchive, openDialog, openItem } from "@/store/uiStore";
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
  const active = items.filter((i) => i.status === "active").sort(byWarmth);
  const shows = active.filter((i) => isSeries(i) && !i.later);
  const games = active.filter((i) => isGame(i) && !isComplete100(i));
  const closest = games.filter((g) => aimsFor100(g) && (completion(g)?.percent ?? 0) >= 80).sort((a, b) => (completion(b)?.percent ?? 0) - (completion(a)?.percent ?? 0));
  return {
    read: active.find((i) => mediumOf(i) === "read"),
    watch: shows.find(isPinned) ?? shows.find((s) => readyEpisodes(s, now).length > 0) ?? shows[0],
    play: games.find(isPinned) ?? closest[0] ?? games[0],
  };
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
  const { theater, people } = stats.movies;
  const company = people.find((p) => p.name.toLowerCase() !== "solo");
  return (
    <div className={css.sticky}>
      <h2>{t().overview.soFar(year)}</h2>
      <button type="button" onClick={() => openArchive({ kinds: LEISURE_BOOKS })}>
        {t().overview.booksRead(stats.books.finished)}
      </button>
      <button type="button" onClick={() => goSection("year", "stats")}>
        {t().overview.watched(hours(sumMins(stats.months.watch)))}
      </button>
      {stats.games.played > 0 && (
        <button type="button" onClick={() => openArchive({ category: "games" })}>
          {t().overview.played(stats.games.played, stats.games.finished)}
        </button>
      )}
      <button type="button" onClick={() => openArchive({ location: "theater" })}>
        {t().overview.trips(theater, theater > 0 && company ? company.name : null)}
      </button>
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
  const chosen = [picks.watch, picks.read, picks.play];
  return (
    <>
      <Toolbar filters={<YearPicker />} />
      <div className={css.spread}>
        <div className={css.collage}>
          {chosen.map(
            (item, i) =>
              item && (
                <Polaroid
                  key={item.id}
                  item={item}
                  index={i * 3}
                  className={cx(css[["watch", "read", "play"][i] ?? ""])}
                  tape={(["teal", "amber", "violet"] as const)[i]}
                  onOpen={() => openItem(item.id)}
                  caption={
                    <>
                      <strong>{item.title}</strong>
                      {caption(item, now)}
                    </>
                  }
                />
              ),
          )}
          <SoFar stats={stats} year={year} />
          {perfect > 0 && <Seal className={css.seal} value={perfect} label={t().overview.at100(perfect)} onOpen={() => goSection("play", "finished")} />}
        </div>
        <MonthChart stats={stats} year={year} />
      </div>
    </>
  );
}
