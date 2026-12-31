"use client";

import { useMemo } from "react";
import { lifetimeStats, type TimeGroup } from "@/domain/stats";
import { durationSpan } from "@/domain/time";
import type { Medium, Platform } from "@/domain/types";
import { t } from "@/i18n";
import { bigHours, humanSpan, platformName, wholeNumber } from "@/i18n/format";
import { useLibrary } from "@/features/shared/hooks";
import { follow, setFilter } from "@/store/uiStore";
import { cx } from "@/ui/cx";
import { CrayonBar, EmptyPage, Paper, StickyNote, TONE_OF, type Tone } from "@/ui/marks";
import { Tape, TAPE_OF, type TapeTone } from "@/ui/Polaroid";
import css from "./Stats.module.css";

const GROUP_MEDIUM: Record<TimeGroup, Medium> = { games: "play", books: "read", manga: "read", tv: "watch", movies: "watch" };
const PLATFORM_TONES: Tone[] = ["plum", "coral", "leaf", "blue", "honey", "teal"];
const groupLabel = (group: TimeGroup): string => (group === "tv" ? t().stats.tvAndAnime : t().categories[group]);

function openGroup(group: TimeGroup): void {
  if (group === "games") return follow({ section: "play", tab: "finished" });
  if (group === "movies") return follow({ section: "watch", tab: "movies" });
  if (group === "tv") return follow({ section: "watch", tab: "tv" });
  if (group === "manga") {
    setFilter("read-genre", "manga");
    return follow({ section: "read", tab: "done" });
  }
  follow({ section: "read", tab: "done" });
}

function openPlatform(platform: Platform): void {
  setFilter("platform", platform);
  follow({ section: "play", tab: "finished" });
}

interface SummaryCardProps {
  value: string;
  title: string;
  sub: string;
  tape: TapeTone;
  onOpen?: () => void;
}

function SummaryCard({ value, title, sub, tape, onOpen }: SummaryCardProps) {
  const body = (
    <>
      <Tape tone={tape} />
      <span className={css.lifeNum}>{value}</span>
      <span className={css.lifeTitle}>{title}</span>
      <span className={css.lifeSub}>{sub}</span>
    </>
  );
  if (onOpen) {
    return (
      <button type="button" className={cx(css.lifeCard, css.lifeAction)} onClick={onOpen}>
        {body}
      </button>
    );
  }
  return <Paper className={css.lifeCard}>{body}</Paper>;
}

/** All-time totals across the whole shelf. */
export function LifetimeStats() {
  const library = useLibrary();
  const stats = useMemo(() => lifetimeStats(library), [library]);
  const L = t().stats.lifetime;

  if (!stats.totalFinished && !stats.totalMins && !stats.books.highlights) {
    return <EmptyPage title={L.emptyTitle}>{t().stats.empty}</EmptyPage>;
  }

  const totalSpan = durationSpan(stats.totalMins);
  const gameSpan = durationSpan(stats.games.mins);
  const maxGroup = Math.max(...stats.groups.map((g) => g.mins), 1);
  const maxPlatform = Math.max(...stats.games.platforms.map((p) => p.mins), 1);

  return (
    <div className={css.lifeWrap}>
      <div className={css.lifeGrid}>
        <SummaryCard
          tape={TAPE_OF.books}
          value={wholeNumber(stats.books.finished)}
          title={L.booksRead(stats.books.finished)}
          sub={L.booksSub(wholeNumber(stats.books.pages), stats.books.highlights, wholeNumber(stats.books.highlights))}
          onOpen={() => follow({ section: "read", tab: "done" })}
        />
        <SummaryCard
          tape={TAPE_OF.movies}
          value={wholeNumber(stats.movies.finished)}
          title={L.moviesSeen(stats.movies.finished)}
          sub={L.moviesSub(bigHours(stats.movies.mins), humanSpan(stats.movies.mins))}
          onOpen={() => follow({ section: "watch", tab: "movies" })}
        />
        <SummaryCard
          tape={TAPE_OF.tv}
          value={wholeNumber(stats.shows.finished)}
          title={L.showsTitle}
          sub={L.showsSub(wholeNumber(stats.shows.episodes), bigHours(stats.shows.mins))}
          onOpen={() => follow({ section: "watch", tab: "tv" })}
        />
        <SummaryCard
          tape={TAPE_OF.games}
          value={wholeNumber(stats.games.finished)}
          title={L.gamesDone(stats.games.finished)}
          sub={L.gamesSub(stats.games.played, bigHours(stats.games.mins))}
          onOpen={() => follow({ section: "play", tab: "finished" })}
        />
        <SummaryCard
          tape="yellow"
          value={wholeNumber(stats.countries)}
          title={L.countriesTitle(stats.countries)}
          sub={L.countriesSub}
        />
        <SummaryCard
          tape="blue"
          value={`${wholeNumber(stats.favorites)} ★`}
          title={L.favoritesTitle(stats.favorites)}
          sub={L.favoritesSub(wholeNumber(stats.totalFinished))}
        />
      </div>

      {(stats.totalMins > 0 || stats.games.platforms.length > 0) && (
        <div className={css.lifeBottom}>
          {stats.totalMins > 0 && (
            <Paper className={css.card} label={L.timeTitle}>
              <Tape tone="yellow" />
              <div className={css.lifeHead}>
                <h2>{L.timeTitle}</h2>
                <span className={css.lifeTotal}>{bigHours(stats.totalMins)}</span>
              </div>
              <StickyNote className={css.bigTime}>
                <strong>{humanSpan(stats.totalMins) || bigHours(stats.totalMins)}</strong>
                {totalSpan.totalDays >= 1 && <span>{L.timeDays(wholeNumber(totalSpan.totalDays))}</span>}
              </StickyNote>
              <ul className={css.bars}>
                {stats.groups.map((g) => {
                  const label = groupLabel(g.group);
                  const hrs = bigHours(g.mins);
                  const span = humanSpan(g.mins);
                  return (
                    <li key={g.group}>
                      <button type="button" onClick={() => openGroup(g.group)}>
                        <span>{label}</span>
                        <span className={css.barValue}>
                          <strong>{hrs}</strong>
                          {span && <small>{`(${span})`}</small>}
                        </span>
                        <CrayonBar percent={(g.mins / maxGroup) * 100} label={`${label}: ${hrs}`} tone={TONE_OF[GROUP_MEDIUM[g.group]]} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </Paper>
          )}

          {stats.games.platforms.length > 0 && (
            <Paper className={css.card} label={L.platformsTitle}>
              <Tape tone={TAPE_OF.games} />
              <div className={css.lifeHead}>
                <h2>{L.platformsTitle}</h2>
                <span className={css.lifeTotal}>{bigHours(stats.games.mins)}</span>
              </div>
              <StickyNote className={cx(css.bigTime, css.bigTimePlum)}>
                <strong>{humanSpan(stats.games.mins) || bigHours(stats.games.mins)}</strong>
                {gameSpan.totalDays >= 1 && <span>{L.platformsDays(wholeNumber(gameSpan.totalDays))}</span>}
              </StickyNote>
              <ul className={css.bars}>
                {stats.games.platforms.map((p, index) => {
                  const label = platformName(p.platform);
                  const hrs = bigHours(p.mins);
                  const span = humanSpan(p.mins);
                  return (
                    <li key={p.platform}>
                      <button type="button" onClick={() => openPlatform(p.platform)}>
                        <span>{label}</span>
                        <span className={css.barValue}>
                          <strong>{hrs}</strong>
                          {span && <small>{`(${span})`}</small>}
                        </span>
                        <CrayonBar percent={(p.mins / maxPlatform) * 100} label={`${label}: ${hrs}`} tone={PLATFORM_TONES[index % PLATFORM_TONES.length]} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </Paper>
          )}
        </div>
      )}
    </div>
  );
}
