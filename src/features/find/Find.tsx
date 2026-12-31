"use client";

import type { ReactNode } from "react";
import { mediumOf } from "@/domain/kinds";
import { byWarmth } from "@/domain/stats";
import { mentions } from "@/domain/text";
import { almostHas } from "@/domain/typos";
import type { MediaItem, Medium } from "@/domain/types";
import { t } from "@/i18n";
import { BELONGS as OF_PLAY, BacklogRows, FinishedRows, PlayingRow } from "@/features/play/Play";
import { BELONGS as OF_READ, ReadingRows } from "@/features/read/Read";
import { useLibrary } from "@/features/shared/hooks";
import { Rows, SectionTitle } from "@/features/shared/TitleRow";
import { MovieRow } from "@/features/watch/MovieRow";
import { SeriesRow } from "@/features/watch/SeriesRow";
import { CourseRow } from "@/features/watch/UpNext";
import { setFind, useUi } from "@/store/uiStore";
import { Icon } from "@/ui/Icon";
import { cx } from "@/ui/cx";
import css from "./Find.module.css";

interface Shelf {
  title: string;
  has: (item: MediaItem) => boolean;
  rows: (list: MediaItem[]) => ReactNode;
}

type Row = (props: { item: MediaItem; index: number }) => ReactNode;
const AnimeRow: Row = (props) => (props.item.kind === "anime_movie" ? <MovieRow {...props} /> : <SeriesRow {...props} />);
const each = (Row: Row) =>
  function rows(list: MediaItem[]): ReactNode {
    return (
      <Rows>
        {list.map((item, i) => (
          <Row key={item.id} item={item} index={i} />
        ))}
      </Rows>
    );
  };

/** The shelves of a section, in the order of its tabs, each drawn as it is there. */
const shelvesOf = (medium: Medium): Shelf[] => {
  const { tabs, categories } = t();
  const books = (list: MediaItem[]): ReactNode => <ReadingRows list={list} />;
  if (medium === "read") return (["reading", "want", "done"] as const).map((tab) => ({ title: tabs[tab], has: OF_READ[tab], rows: books }));
  if (medium === "play")
    return [
      { title: tabs.playing, has: OF_PLAY.playing, rows: each(PlayingRow) },
      { title: tabs.backlog, has: OF_PLAY.backlog, rows: (list) => <BacklogRows list={list} /> },
      { title: tabs.finished, has: (g) => g.status === "finished", rows: (list) => <FinishedRows list={list} /> },
    ];
  return [
    { title: tabs.tv, has: (i) => i.kind === "tv", rows: each(SeriesRow) },
    { title: tabs.movies, has: (i) => i.kind === "movie", rows: each(MovieRow) },
    { title: tabs.anime, has: (i) => i.kind === "anime_tv" || i.kind === "anime_movie", rows: each(AnimeRow) },
    { title: categories.courses, has: (i) => i.kind === "course", rows: each(CourseRow) },
  ];
};

/** Looks through every shelf of the open section, by title or by who made it. */
export function Find() {
  const typed = useUi((s) => s.find ?? "");
  const section = useUi((s) => s.route.section);
  const { items } = useLibrary();
  if (section === "year") return null;
  const by = (fits: (name: string, typed: string) => boolean): MediaItem[] =>
    typed.trim() ? items.filter((i) => mediumOf(i) === section && [i.title, i.subtitle, i.creator].some((name) => fits(name, typed))).sort(byWarmth) : [];
  const exact = by(mentions);
  /** Only when nothing is written that way was it a slip. */
  const found = exact.length ? exact : by(almostHas);
  const shelves = shelvesOf(section).map((shelf) => ({ ...shelf, list: found.filter(shelf.has) }));
  return (
    <>
      <div data-find className={cx(css.field, !typed.trim() && css.over)}>
        <Icon name="search" size={24} />
        <input type="search" autoFocus enterKeyHint="search" aria-label={t().common.find} placeholder={t().common.find} value={typed} onChange={(e) => setFind(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setFind(null)} />
        <button type="button" aria-label={t().common.close} onClick={() => setFind(null)}>
          <Icon name="close" />
        </button>
      </div>
      {shelves.map(({ title, list, rows }) => list.length > 0 && (
        <section key={title}>
          <SectionTitle>{title}</SectionTitle>
          {rows(list)}
        </section>
      ))}
      {typed.trim() && !found.length && <p>{t().common.noMatch}</p>}
    </>
  );
}
