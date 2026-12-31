"use client";

import { byPause, byYear } from "@/domain/groups";
import { KINDS, mediumOf } from "@/domain/kinds";
import { logUnits, startRun } from "@/domain/mutations";
import { currentRun, isIn, lastFinished, progressOf, totalMins } from "@/domain/progress";
import { followsReader } from "@/domain/reader";
import { FORMATS } from "@/domain/schema";
import { byWarmth } from "@/domain/stats";
import type { Format, MediaItem, MediaKind } from "@/domain/types";
import { t } from "@/i18n";
import { progressUnit } from "@/i18n/format";
import { describe, formatNames, joined, volumes } from "@/features/shared/describe";
import { Groups } from "@/features/shared/Groups";
import { ResumeButton } from "@/features/shared/ResumeButton";
import { useFilter, useItems, useToday } from "@/features/shared/hooks";
import { ProgressLine } from "@/features/shared/ProgressLine";
import { isWith, withOptions } from "@/features/shared/withFilter";
import { Actions, FindButton, Rows, SectionTitle, TitleRow, Toolbar } from "@/features/shared/TitleRow";
import { PlaceButton } from "@/features/shared/PlaceButton";
import { LookUpNote } from "@/features/quotes/LookUps";
import { editReading } from "@/features/shared/editReading";
import { editItem } from "@/store/shelfStore";
import { openDialog, useUi } from "@/store/uiStore";
import type { TabOf } from "@/store/routes";
import { Button } from "@/ui/Button";
import { Select } from "@/ui/Select";
import { EmptyPage } from "@/ui/marks";

type Genre = keyof typeof KIND_OF;
const KIND_OF = { fiction: "book_fiction", nonfiction: "book_nonfiction", growth: "book_growth", technical: "book_technical", manga: "manga" } as const satisfies Record<string, MediaKind>;
const GENRES = Object.keys(KIND_OF) as Genre[];
const ofGenre = (item: MediaItem, genre: Genre | "all"): boolean => genre === "all" || item.kind === KIND_OF[genre];
const ofFormat = (item: MediaItem, format: Format | "all"): boolean => format === "all" || isIn(item, format);

export const isRead = (i: MediaItem): boolean => mediumOf(i) === "read";
export const BELONGS: Record<TabOf<"read">, (i: MediaItem) => boolean> = {
  reading: (i) => i.status === "active",
  want: (i) => i.status === "queued",
  done: (i) => i.status === "finished" || i.status === "dropped",
};
const byFinish = (a: MediaItem, b: MediaItem): number => (lastFinished(b) ?? "").localeCompare(lastFinished(a) ?? "");

/** The genre and format chosen for the whole of Read, and what they leave of `items`. */
/** `filtered` when there is something, only not of the kind asked for. */
export const NothingToRead = ({ filtered, manga }: { filtered: boolean; manga: boolean }) => (
  <EmptyPage title={t().read.emptyTitle} action={<Button onClick={() => openDialog({ type: "add", category: manga ? "manga" : "books" })}>{manga ? t().read.addManga : t().read.addBook}</Button>}>
    {filtered ? t().common.noMatch : manga ? t().read.emptyManga : t().read.emptyBooks}
  </EmptyPage>
);

export function useReadFilters(items: MediaItem[]) {
  const [genre, setGenre] = useFilter<Genre | "all">("read-genre", ["all", ...GENRES]);
  const people = withOptions(items);
  const [format, setFormat] = useFilter<string>("read-format", ["all", ...FORMATS, ...people.map((p) => p.value)]);
  const fits = (i: MediaItem, choice: string): boolean => isWith(i, choice) ?? ofFormat(i, choice as Format | "all");
  const list = items.filter((i) => ofGenre(i, genre) && fits(i, format));
  const toolbar = (
    <Toolbar
      filters={
        <Select
          bare
          label={t().read.genre}
          value={genre}
          onChange={setGenre}
          options={(["all", ...GENRES] as const).map((value) => ({
            value,
            label: value === "all" ? t().read.allGenres : t().read.genres[value],
            count: items.filter((i) => ofGenre(i, value) && fits(i, format)).length,
          }))}
        />
      }
    >
      <FindButton />
      <Select
        narrow
        label={t().common.format}
        value={format}
        onChange={setFormat}
        options={[...(["all", ...FORMATS] as const)
          .map((value) => ({ value: value as string, label: value === "all" ? t().read.allFormats : t().formats[value], count: items.filter((i) => ofGenre(i, genre) && fits(i, value)).length }))
          .filter((o) => o.count > 0 || o.value === "all" || o.value === format),
          ...people]}
      />
    </Toolbar>
  );
  return { list, toolbar, manga: genre === "manga" };
}

export function ReadingRow({ item, index }: { item: MediaItem; index: number }) {
  const now = useToday();
  const unit = KINDS[item.kind].unit;
  const progress = progressOf(item);
  if (!unit) return null;
  // Nothing read yet: an empty bar says nothing, the length does.
  const begun = Boolean(progress?.done);
  const length = !begun && progress?.total ? progressUnit(progress.total, unit.name) : "";
  return (
    <TitleRow item={item} index={index} meta={item.status === "active" ? joined(item.runs.length > 1 && t().read.rereading, item.creator, formatNames(item), volumes(item), length) : describe(item)}>
      {item.status === "active" && begun && <ProgressLine progress={progress} mins={totalMins(item)} title={item.title} />}
      <ResumeButton item={item} />
      {item.status === "active" && !item.later && (
        <Actions>
          {unit.step ? <Button onClick={() => editReading(item, logUnits(1, now))}>+{progressUnit(1, unit.name)}</Button> : !followsReader(item) && <PlaceButton item={item} />}
        </Actions>
      )}
      {(item.status === "queued" || item.status === "dropped") && (
        <Actions>
          <Button onClick={() => editItem(item.id, startRun(now))}>{currentRun(item) ? t().common.resume : t().read.start}</Button>
        </Actions>
      )}
    </TitleRow>
  );
}

export const ReadingRows = ({ list }: { list: MediaItem[] }) => (
  <Rows>
    {list.map((item, i) => (
      <ReadingRow key={item.id} item={item} index={i} />
    ))}
  </Rows>
);

export function Read() {
  const tab = useUi((s) => (s.route.section === "read" ? s.route.tab : "reading"));
  const items = useItems(isRead).filter(BELONGS[tab]);
  const { list, toolbar, manga } = useReadFilters(items);
  const sorted = list.sort(tab === "done" ? byFinish : byWarmth);
  const main = sorted.filter((i) => i.status !== "dropped");
  const dropped = sorted.filter((i) => i.status === "dropped");
  const any = useItems(isRead).length > 0;
  return (
    <>
      {any && toolbar}
      {tab === "reading" && <LookUpNote />}
      <Groups groups={tab === "done" ? byYear(main, lastFinished) : tab === "reading" ? byPause(main) : main.length ? [{ name: "watchlist", items: main }] : []}>
        {(item, i) => <ReadingRow key={item.id} item={item} index={i} />}
      </Groups>
      {dropped.length > 0 && (
        <>
          <SectionTitle>{t().common.putDown}</SectionTitle>
          <ReadingRows list={dropped} />
        </>
      )}
      {!sorted.length && <NothingToRead filtered={items.length > 0} manga={manga} />}
    </>
  );
}
