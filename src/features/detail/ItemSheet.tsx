"use client";

import { useEffect, useState, type ReactNode } from "react";
import { isCourse, isGame, isMovie, isSeries, mediumOf } from "@/domain/kinds";
import { keepDlc } from "@/domain/dlc";
import { dropItem, finishRun, pauseItem, reopen, startRun, toggleEndless, toggleFavorite, toggleLater, togglePin, unstart } from "@/domain/mutations";
import { aimsFor100, canPin, isComing, isComplete100, isPinned } from "@/domain/progress";
import { saysMore } from "@/domain/text";
import type { MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { comesOut, countryName, platformName } from "@/i18n/format";
import { BookQuotes } from "@/features/quotes/BookQuotes";
import { formatNames, joined } from "@/features/shared/describe";
import { editReading } from "@/features/shared/editReading";
import { useLibrary, useToday, useWide } from "@/features/shared/hooks";
import { editItem, setGoal100 } from "@/store/shelfStore";
import { closeDialog } from "@/store/uiStore";
import { Button } from "@/ui/Button";
import { Icon } from "@/ui/Icon";
import { Tabs } from "@/ui/controls";
import { StickyNote } from "@/ui/marks";
import { Polaroid } from "@/ui/Polaroid";
import { Sheet } from "@/ui/Sheet";
import { Achievements, Completion, hasAchievements } from "./Completion";
import { EditForm, TitleTools } from "./Details";
import { Episodes } from "./Episodes";
import css from "./ItemSheet.module.css";
import { Dlcs } from "./Dlcs";
import { useDlcs } from "@/services/about";
import { takeOwned } from "@/services/imports/steamOwned";
import { Lessons } from "./Lessons";
import { PlanLine } from "./PlanLine";
import { ReadingProgress } from "./ReadingProgress";
import { Runs, Viewings } from "./Runs";

type Pane = "main" | "achievements" | "dlcs" | "runs" | "quotes" | "lookups";
const mainLabel = (item: MediaItem): string => {
  if (isSeries(item)) return t().detail.episodes;
  return item.kind === "course" ? t().detail.lessons : t().detail.overview;
};
/** Games and books have everything on their first page, the log included. */
const onePage = (item: MediaItem): boolean => isGame(item) || (mediumOf(item) === "read" && !isCourse(item));
const runsLabel = (item: MediaItem): string => (isMovie(item) ? t().detail.viewings : t().detail.runs[mediumOf(item)]);

/** Start, finish or reopen, whichever makes sense now. Movies are logged as viewings instead. */
function StatusButtons({ item, onLog }: { item: MediaItem; onLog: () => void }) {
  const now = useToday();
  if (isMovie(item)) {
    const seen = item.runs.some((r) => Boolean(r.finishedAt));
    return (
      <>
        <Button onClick={onLog}>{item.runs.length ? t().detail.logAnother : t().detail.iWatchedIt}</Button>
        {item.status === "dropped" ? (
          <Button tone="plain" onClick={() => editItem(item.id, unstart)}>
            {t().detail.backToQueue}
          </Button>
        ) : (
          !seen && (
            <Button tone="plain" onClick={() => editItem(item.id, dropItem)}>
              {t().detail.putDown}
            </Button>
          )
        )}
      </>
    );
  }
  const medium = mediumOf(item);
  const endlessBtn = isGame(item) && (
    <Button tone="plain" onClick={() => editItem(item.id, toggleEndless(now))}>
      {item.endless ? t().detail.notEndless : t().detail.endless}
    </Button>
  );
  if (item.status === "active") {
    return (
      <>
        {/* A show is finished by its last episode. */}
        {!(isSeries(item) && item.episodes.length > 0) && (
          <Button tone="sage" onClick={() => editReading(item, finishRun(now))}>
            {t().detail.finished[medium]}
          </Button>
        )}
        {!isCourse(item) && (
          <Button tone="plain" onClick={() => editItem(item.id, toggleLater)}>
            {item.later ? t().watch.backInLine : t().watch.later}
          </Button>
        )}
        {endlessBtn}
        <Button tone="plain" onClick={() => editItem(item.id, dropItem)}>
          {t().detail.putDown}
        </Button>
        <Button tone="plain" onClick={() => editItem(item.id, unstart)}>
          {t().detail.backToQueue}
        </Button>
      </>
    );
  }
  if (item.status === "finished") {
    return (
      <>
        <Button onClick={() => editItem(item.id, startRun(now))}>{t().detail.again[medium]}</Button>
        <Button tone="plain" onClick={() => editItem(item.id, reopen)}>
          {t().detail.notFinished}
        </Button>
        {endlessBtn}
        <Button tone="plain" onClick={() => editItem(item.id, dropItem)}>
          {t().detail.putDown}
        </Button>
        <Button tone="plain" onClick={() => editItem(item.id, unstart)}>
          {t().detail.backToQueue}
        </Button>
      </>
    );
  }
  return (
    <>
      <Button onClick={() => editItem(item.id, startRun(now))}>{item.runs.length ? t().common.resume : item.kind === "course" ? t().watch.startCourse : t()[medium].start}</Button>
      {item.status === "dropped" && !isCourse(item) && (
        <Button tone="plain" onClick={() => editItem(item.id, pauseItem(now))}>
          {t().watch.later}
        </Button>
      )}
      {endlessBtn}
      {item.status === "dropped" ? (
        <Button tone="plain" onClick={() => editItem(item.id, unstart)}>
          {t().detail.backToQueue}
        </Button>
      ) : (
        <Button tone="plain" onClick={() => editItem(item.id, dropItem)}>
          {t().detail.putDown}
        </Button>
      )}
    </>
  );
}

function MainPane({ item, onAchievements }: { item: MediaItem; onAchievements: () => void }): ReactNode {
  if (isGame(item)) return <Completion item={item} onAchievements={onAchievements} />;
  if (isSeries(item)) return <Episodes item={item} />;
  if (isCourse(item)) return <Lessons item={item} />;
  return <ReadingProgress item={item} />;
}

export function ItemSheet({ id }: { id: string }) {
  const item = useLibrary().items.find((i) => i.id === id);
  const [pane, setPane] = useState<Pane>("main");
  const [logging, setLogging] = useState(false);
  /** Takes the place of the first page, so there is one thing to save at a time. */
  const [editing, setEditing] = useState(false);
  const now = useToday();
  const wide = useWide();
  const { dlcs, asking } = useDlcs(item);
  /** A page that opened without knowing keeps the tab to the end, whatever the answer, so no tab comes or goes. */
  const [openedAsking] = useState(asking);
  useEffect(() => {
    for (const dlc of takeOwned(dlcs)) editItem(id, keepDlc(dlc));
  }, [id, dlcs]);
  if (!item) return null;
  /** What you think now: the latest time you wrote something. On one page with the log it is there already. */
  const notes = onePage(item) ? undefined : item.runs.findLast((run) => run.notes)?.notes;
  const log = (): void => {
    setEditing(false);
    setPane("runs");
    setLogging(true);
  };
  /** With the title on a desk's left page, or between it and the tabs on a phone. */
  const status = (
    <div className={css.status}>
      <StatusButtons item={item} onLog={log} />
    </div>
  );
  const tools = (
    <TitleTools
      item={item}
      editing={editing}
      onEdit={() => {
        setPane("main");
        setEditing(true);
      }}
    />
  );
  const shown: Pane = isMovie(item) && pane === "main" ? "runs" : onePage(item) && pane === "runs" ? "main" : pane;
  const panes: { value: Pane; label: string }[] = [
    ...(isMovie(item) ? [] : [{ value: "main" as const, label: mainLabel(item) }]),
    ...(hasAchievements(item) ? [{ value: "achievements" as const, label: t().detail.achievements }] : []),
    ...(isGame(item) && (openedAsking || item.dlcs.length > 0 || dlcs.length > 0) ? [{ value: "dlcs" as const, label: t().detail.dlcs }] : []),
    ...(onePage(item) ? [] : [{ value: "runs" as const, label: runsLabel(item) }]),
    ...(mediumOf(item) === "read" ? [{ value: "quotes" as const, label: t().quotes.tab }] : []),
    ...(item.highlights.some((h) => h.kind === "lookup") ? [{ value: "lookups" as const, label: t().quotes.lookups }] : []),
  ];
  return (
    <Sheet
      spread
      title={item.title}
      onClose={closeDialog}
      header={
        <div className={css.head}>
          <Polaroid item={{ ...item, favorite: false }} onOpen={() => setPane("runs")} />
          <div>
            <h2>{item.title}</h2>
            {saysMore(item.subtitle, item.title) && <p>{item.subtitle}</p>}
            <p>{joined(t().kinds[item.kind], item.platform && platformName(item.platform), formatNames(item), item.provider)}</p>
            <p className={css.credit}>{joined(item.creator, item.country && countryName(item.country), item.year, isComing(item, now) && comesOut(item.releaseDate!, now))}</p>
            <div className={css.marks}>
            <button type="button" className={css.favorite} aria-pressed={item.favorite} onClick={() => editItem(item.id, toggleFavorite)}>
              <span aria-hidden="true">{item.favorite ? "★" : "☆"}</span> {t().common.favorite}
            </button>
            {isGame(item) && (item.status === "active" || item.status === "finished") && (
              <button type="button" className={css.favorite} aria-pressed={aimsFor100(item) || isComplete100(item)} disabled={isComplete100(item)} onClick={() => setGoal100(item.id, !aimsFor100(item))}>
                <Icon name="trophy" size={22} /> 100%
              </button>
            )}
            {canPin(item) && (
              <button type="button" className={css.favorite} aria-pressed={isPinned(item)} onClick={() => editItem(item.id, togglePin)}>
                <Icon name="pin" size={22} /> {t().common.pin}
              </button>
            )}
            <PlanLine item={item} />
            {item.withWhom.length > 0 && <span className={css.favorite}><Icon name="heart" size={20} /> {t().describe.withPerson(item.withWhom.join(", "))}</span>}
            </div>
          </div>
          {wide && status}
          {wide && tools}
          {notes && (
            <StickyNote className={css.thoughts}>{notes}</StickyNote>
          )}
        </div>
      }
    >
      {!wide && status}
      {panes.length > 1 && <Tabs label={t().detail.about} options={panes} value={shown} onChange={(next) => {
        setPane(next);
        setEditing(false);
      }} />}
      {shown === "main" && !editing && <MainPane item={item} onAchievements={() => setPane("achievements")} />}
      {shown === "achievements" && <Achievements item={item} />}
      {shown === "dlcs" && <Dlcs item={item} known={dlcs} asking={asking} />}
      {shown === "runs" && !editing && (isMovie(item) ? <Viewings item={item} logging={logging} onLogged={() => setLogging(false)} /> : <Runs item={item} logging={logging} onLogged={() => setLogging(false)} />)}
      {shown === "quotes" && <BookQuotes key="quotes" item={item} kind="quote" />}
      {shown === "lookups" && <BookQuotes key="lookups" item={item} kind="lookup" />}
      {editing && <EditForm item={item} onDone={() => setEditing(false)} />}
      {!wide && shown === panes[0]!.value && <footer className={css.foot}>{tools}</footer>}
    </Sheet>
  );
}
