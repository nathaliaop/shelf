"use client";

import { useState, type ReactNode } from "react";
import { monthOf, yearOf } from "@/domain/dates";
import { LEISURE_BOOKS } from "@/domain/kinds";
import type { TimeGroup } from "@/domain/stats";
import { sumMins } from "@/domain/time";
import type { MediaKind, Medium } from "@/domain/types";
import { t } from "@/i18n";
import { hours, platformName, wholeNumber } from "@/i18n/format";
import { useToday } from "@/features/shared/hooks";
import { Toolbar } from "@/features/shared/TitleRow";
import { follow, openArchive, setFilter } from "@/store/uiStore";
import { cx } from "@/ui/cx";
import { CrayonBar, EmptyPage, TONE_OF } from "@/ui/marks";
import { TAPE_OF } from "@/ui/Polaroid";
import { Seal } from "@/ui/Seal";
import { LifetimeStats } from "./LifetimeStats";
import { MonthChart } from "./MonthChart";
import { OriginsCard } from "./OriginsCard";
import { Card } from "./Card";
import css from "./Stats.module.css";
import { useYearStats } from "./useYearStats";
import { YearPicker } from "./Year";

const GROUP_KINDS: Record<TimeGroup, MediaKind[]> = {
  games: ["game"],
  books: LEISURE_BOOKS,
  tv: ["tv", "anime_tv"],
  manga: ["manga"],
  movies: ["movie", "anime_movie"],
};
const GROUP_MEDIUM: Record<TimeGroup, Medium> = { games: "play", books: "read", manga: "read", tv: "watch", movies: "watch" };
const groupLabel = (group: TimeGroup): string => (group === "tv" ? t().stats.tvAndAnime : t().categories[group]);
const FILMS: MediaKind[] = ["movie", "anime_movie"];

interface Bar {
  label: string;
  /** Gives the bar its colour. */
  medium?: Medium;
  value: number;
  text: string;
  onOpen: () => void;
}
/** Labelled bars on one scale. Each opens the titles it counts. */
function Bars({ bars, medium = "read" }: { bars: Bar[]; medium?: Medium }) {
  const peak = Math.max(...bars.map((b) => b.value), 1);
  return (
    <ul className={css.bars}>
      {bars.map((b) => (
        <li key={b.label}>
          <button type="button" onClick={b.onOpen}>
            <span>{b.label}</span>
            <strong>{b.text}</strong>
            <CrayonBar percent={(b.value / peak) * 100} label={`${b.label}: ${b.text}`} tone={TONE_OF[b.medium ?? medium]} />
          </button>
        </li>
      ))}
    </ul>
  );
}

const Fact = ({ value, label, onOpen }: { value: ReactNode; label: string; onOpen?: () => void }) => {
  const body = (
    <>
      <strong>{value}</strong> {label}
    </>
  );
  return onOpen ? (
    <button type="button" className={css.fact} onClick={onOpen}>
      {body}
    </button>
  ) : (
    <p className={css.fact}>{body}</p>
  );
};

const openCourses = (): void => {
  setFilter("courses", "all");
  follow({ section: "watch", tab: "next" }, "courses");
};

/** All your hours in a year, and where they went. */
export function TimeCard() {
  const now = useToday();
  const { year, stats } = useYearStats();
  const monthsSoFar = yearOf(now) === year ? monthOf(now) + 1 : 12;
  return (
    <Card title={t().stats.timeSpent}>
      <p className={css.hero}>
        <strong>{hours(stats.totalMins)}</strong> {t().stats.aMonth(hours(sumMins(stats.months.all) / monthsSoFar))}
      </p>
      <Bars
        bars={stats.groups
          .filter((g) => g.mins > 0)
          .map(({ group, mins }) => ({
            label: groupLabel(group),
            medium: GROUP_MEDIUM[group],
            value: mins,
            text: hours(mins),
            onOpen: () => openArchive({ kinds: GROUP_KINDS[group] }),
          }))}
      />
    </Card>
  );
}

export function Stats() {
  const [scope, setScope] = useState<"year" | "all">("year");
  const { year, stats } = useYearStats();
  const { books, manga, movies, episodes, courses, manuals, games } = stats;
  const filters = (
    <div className={css.scope} role="group" aria-label={t().stats.lifetime.scopeLabel}>
      <span className={cx(scope === "all" && css.yearMuted)} onClick={() => scope === "all" && setScope("year")}>
        <YearPicker onPick={() => setScope("year")} />
      </span>
      <button
        type="button"
        className={cx(css.scopePill, scope === "all" && css.scopeActive)}
        aria-pressed={scope === "all"}
        onClick={() => setScope((s) => (s === "all" ? "year" : "all"))}
      >
        {t().stats.lifetime.toggle}
      </button>
    </div>
  );
  if (scope === "all") {
    return (
      <>
        <Toolbar filters={filters} />
        <LifetimeStats />
      </>
    );
  }
  if (!stats.totalMins && !stats.finished.length && !courses.mins && !manuals.mins) {
    return (
      <>
        <Toolbar filters={filters} />
        <EmptyPage title={t().stats.emptyTitle(year)}>{t().stats.empty}</EmptyPage>
      </>
    );
  }
  return (
    <>
      <Toolbar filters={filters} />
      <div className={css.cards}>
        <MonthChart stats={stats} year={year} />
        <TimeCard />
        <OriginsCard finished={stats.finished} />
        <Card title={t().categories.books} tape={TAPE_OF.books}>
          <Fact value={books.finished} label={t().stats.finishedPages(wholeNumber(books.pages))} onOpen={() => openArchive({ kinds: LEISURE_BOOKS })} />
          <Bars medium="read" bars={books.byKind.filter((b) => b.finished || b.mins).map((b) => ({ label: t().kinds[b.kind], value: b.finished, text: `${b.finished} · ${hours(b.mins)}`, onOpen: () => openArchive({ kinds: [b.kind] }) }))} />
          <div className={css.chips}>
            {(["Physical", "Ebook", "Audiobook"] as const).map((format) => (
              <button key={format} type="button" onClick={() => openArchive({ kinds: LEISURE_BOOKS, format })}>
                {t().formats[format]} {books.byFormat[format]}
              </button>
            ))}
          </div>
        </Card>
        <Card title={t().categories.manga} tape={TAPE_OF.manga}>
          <Fact value={manga.chapters} label={t().stats.chapters} />
          <Fact value={manga.volumes} label={t().stats.volumes} />
          <button type="button" className={css.fact} onClick={() => (setFilter("read-genre", "manga"), follow({ section: "read", tab: manga.finished ? "done" : "reading" }))}>
            {t().stats.doneAndOngoing(manga.finished, manga.ongoing)}
          </button>
        </Card>
        <Card title={t().categories.movies} tape={TAPE_OF.movies}>
          <Fact value={movies.watches} label={t().stats.viewings(movies.watches)} onOpen={() => openArchive({ kinds: FILMS })} />
          <Bars
            medium="watch"
            bars={(["theater", "home"] as const).map((place) => ({
              label: t().common[place],
              value: movies[place],
              text: String(movies[place]),
              onOpen: () => openArchive({ kinds: FILMS, location: place }),
            }))}
          />
          {movies.people.length > 0 && (
            <div className={css.chips}>
              {movies.people.map(({ name, count }) => (
                <button key={name} type="button" onClick={() => openArchive({ person: name })}>
                  {name} {count}
                </button>
              ))}
            </div>
          )}
        </Card>
        <Card title={t().stats.episodes} tape={TAPE_OF.tv}>
          <Fact value={episodes.tv} label={t().stats.tvEpisodes} onOpen={() => follow({ section: "watch", tab: "tv" }, "all")} />
          <Fact value={episodes.anime} label={t().stats.animeEpisodes} onOpen={() => follow({ section: "watch", tab: "anime" }, "series")} />
        </Card>
        {courses.mins + manuals.mins + courses.finished + courses.ongoing + manuals.finished + manuals.ongoing > 0 && (
          <Card title={t().stats.study} tape={TAPE_OF.courses}>
            <Fact value={hours(courses.mins + manuals.mins)} label={t().stats.studied} />
            {courses.finished + courses.ongoing > 0 && (
              <button type="button" className={css.fact} onClick={openCourses}>
                {t().categories.courses}: {t().stats.doneAndOngoing(courses.finished, courses.ongoing)}
              </button>
            )}
            {manuals.finished + manuals.ongoing > 0 && (
              <button type="button" className={css.fact} onClick={() => (setFilter("read-genre", "technical"), follow({ section: "read", tab: manuals.finished ? "done" : "reading" }))}>
                {t().stats.manuals}: {t().stats.doneAndOngoing(manuals.finished, manuals.ongoing)}
              </button>
            )}
            <p className={css.note}>{t().stats.studyApart(hours(stats.totalMins))}</p>
          </Card>
        )}
        <Card title={t().categories.games} tape={TAPE_OF.games}>
          <Fact value={games.played} label={t().stats.gamesPlayed(games.finished)} onOpen={() => openArchive({ category: "games" })} />
          {games.perfect.length > 0 && <Seal className={css.seal} value={games.perfect.length} label={t().overview.at100(games.perfect.length)} onOpen={() => openArchive({ perfect: true })} />}
          <Bars
            medium="play"
            bars={games.platforms.map((p) => ({
              label: platformName(p.platform),
              value: p.mins,
              text: t().stats.onPlatform(p.games, hours(p.mins)),
              onOpen: () => {
                setFilter("platform", p.platform);
                follow({ section: "play", tab: "playing" });
              },
            }))}
          />
          <p>{t().stats.gameFacts(games.digital, games.physical, games.achievements)}</p>
        </Card>
      </div>
    </>
  );
}
