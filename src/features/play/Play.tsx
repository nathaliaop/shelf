"use client";

import { Fragment, type ReactNode } from "react";
import { PLATFORMS } from "@/domain/schema";
import { isGame } from "@/domain/kinds";
import { byPause, byYear } from "@/domain/groups";
import { finishedBack, startRun, stillPlaying, toggleGoal } from "@/domain/mutations";
import { aimsFor100, completion, currentRun, deckVerdict, finishedByConsole, isComplete100, isOn, lastFinished, totalMins } from "@/domain/progress";
import { byWarmth } from "@/domain/stats";
import type { MediaItem, Platform } from "@/domain/types";
import { t } from "@/i18n";
import { hours, longDate, platformName, shortDate } from "@/i18n/format";
import { formatNames, hoursByPlatform, joined, runDates } from "@/features/shared/describe";
import { Groups } from "@/features/shared/Groups";
import { ResumeButton } from "@/features/shared/ResumeButton";
import { useFilter, useItems, useToday } from "@/features/shared/hooks";
import { ProgressLine } from "@/features/shared/ProgressLine";
import { RunsOn } from "@/features/shared/RunsOn";
import { isWith, withOptions } from "@/features/shared/withFilter";
import { Actions, FindButton, Rows, SectionTitle, TitleRow, Toolbar } from "@/features/shared/TitleRow";
import { editItem, setGoal100 } from "@/store/shelfStore";
import { openDialog, openItem, useUi } from "@/store/uiStore";
import { Button } from "@/ui/Button";
import { Select } from "@/ui/Select";
import { CheckBox, EmptyPage, Stamp, StickyNote } from "@/ui/marks";
import css from "./Play.module.css";

const place = (item: MediaItem): string => joined(item.platform && platformName(item.platform), formatNames(item));
export const percent = (item: MediaItem): number => completion(item)?.percent ?? 0;

/** The last two goals done and the next two to do. */
function GoalPeek({ item }: { item: MediaItem }) {
  const now = useToday();
  if (!item.checklist.length || item.achievementTotals || item.achievements.length) return null;
  const peek = [...item.checklist.filter((c) => c.done).slice(-2), ...item.checklist.filter((c) => !c.done).slice(0, 2)];
  return (
    <div className={css.goals}>
      {peek.map((goal) => (
        <CheckBox key={goal.id} checked={goal.done} onChange={() => editItem(item.id, toggleGoal(goal.id, now))}>
          {goal.label}
        </CheckBox>
      ))}
      {item.checklist.length > peek.length && (
        <button type="button" className={css.link} onClick={() => openItem(item.id)}>
          {t().play.allGoals(item.checklist.length)}
        </button>
      )}
    </div>
  );
}

export function PlayingRow({ item, index }: { item: MediaItem; index: number }) {
  const run = currentRun(item);
  const split = hoursByPlatform(item);
  return (
    <TitleRow item={item} index={index} meta={joined(place(item), run?.startedAt && t().describe.since(shortDate(run.startedAt)))}>
      {totalMins(item) > 0 && <Stamp>{hours(totalMins(item))}</Stamp>}
      {split && <p>{split}</p>}
      {aimsFor100(item) && <ProgressLine progress={completion(item)} title={item.title} />}
      {item.missables && (
        <StickyNote>
          <strong>{t().play.missable}</strong> {item.missables}
        </StickyNote>
      )}
      {aimsFor100(item) && !item.later && <GoalPeek item={item} />}
      <ResumeButton item={item} />
    </TitleRow>
  );
}

export function Playing({ games }: { games: MediaItem[] }) {
  const list = [...games].sort(byWarmth);
  return list.length ? (
    <Groups groups={byPause(list)}>{(item, i) => <PlayingRow key={item.id} item={item} index={i} />}</Groups>
  ) : (
    <NoGames title={t().play.playingEmptyTitle}>{t().play.playingEmpty}</NoGames>
  );
}

/** The nearest to 100% first. */
export const byGoal = (a: MediaItem, b: MediaItem): number => percent(b) - percent(a) || byWarmth(a, b);

/** Only what is still on its way to 100%, the nearest first. Once there, a game is under Finished. */
function Goals({ games }: { games: MediaItem[] }) {
  const open = [...games].sort(byGoal);
  if (!open.length) return <NoGames title={t().play.goalsEmptyTitle}>{t().play.goalsEmpty}</NoGames>;
  return (
    <>
      <SectionTitle>{t().play.inProgress}</SectionTitle>
      <Rows>
        {open.map((item, i) => (
          <TitleRow key={item.id} item={item} index={i} meta={joined(place(item), `${percent(item)}%`)}>
            <ProgressLine progress={completion(item)} title={item.title} />
            <Actions>
              <Button tone="plain" onClick={() => setGoal100(item.id, false)}>
                {t().play.removeGoal}
              </Button>
            </Actions>
          </TitleRow>
        ))}
      </Rows>
    </>
  );
}

export function BacklogRows({ list }: { list: MediaItem[] }) {
  const now = useToday();
  return (
    <Rows>
      {list.map((item, i) => {
        const last = item.status === "dropped" ? currentRun(item)?.lastAt : null;
        return (
          <TitleRow key={item.id} item={item} index={i} meta={joined(item.creator, place(item), last && t().play.lastPlayed(longDate(last)))}>
            {totalMins(item) > 0 && <Stamp>{hours(totalMins(item))}</Stamp>}
            <RunsOn item={item} />
            <Actions>
              <Button onClick={() => editItem(item.id, startRun(now))}>{item.runs.length ? t().common.resume : t().play.start}</Button>
              {last && (
                <Button tone="plain" onClick={() => editItem(item.id, finishedBack(last))}>
                  {t().play.didFinish}
                </Button>
              )}
            </Actions>
          </TitleRow>
        );
      })}
    </Rows>
  );
}

const VERDICTS = ["well", "tweaks", "no", null] as const;
const byDeck = (a: MediaItem, b: MediaItem): number => VERDICTS.indexOf(deckVerdict(a)) - VERDICTS.indexOf(deckVerdict(b)) || byWarmth(a, b);

/** Looked at for the Deck, what runs best comes first, each kind under its name. */
function Backlog({ games, platform }: { games: MediaItem[]; platform: string }) {
  const forDeck = platform === "Steam Deck";
  const queued = games.filter((g) => g.status === "queued").sort(forDeck ? byDeck : byWarmth);
  const dropped = games.filter((g) => g.status === "dropped").sort(forDeck ? byDeck : byWarmth);
  if (!queued.length && !dropped.length) return <NoGames title={t().play.backlogEmptyTitle}>{t().play.backlogEmpty}</NoGames>;
  return (
    <>
      {forDeck
        ? VERDICTS.map((verdict) => ({ verdict, list: queued.filter((g) => deckVerdict(g) === verdict) }))
            .filter(({ list }) => list.length > 0)
            .map(({ verdict, list }) => (
              <Fragment key={verdict}>
                {verdict && <SectionTitle aside={list.length}>{t().play.deckGroups[verdict]}</SectionTitle>}
                <BacklogRows list={list} />
              </Fragment>
            ))
        : queued.length > 0 && <BacklogRows list={queued} />}
      {dropped.length > 0 && (
        <>
          <SectionTitle>{t().common.putDown}</SectionTitle>
          <BacklogRows list={dropped} />
        </>
      )}
    </>
  );
}

const finishedAt = (game: MediaItem): string | null => lastFinished(game) ?? game.completedAt;

/** Favourites, then the years. The stamp says which ones are at 100%. */
export const FinishedRows = ({ list }: { list: MediaItem[] }) => (
  <Groups groups={byYear(list, finishedAt)}>
    {(item, i) => {
      const run = currentRun(item);
      return (
        <TitleRow key={item.id} item={item} index={i} meta={joined(place(item), run && runDates(run))}>
          <Stamp>{joined(isComplete100(item) && "100%", totalMins(item) > 0 && hours(totalMins(item))) || t().play.finishedStamp}</Stamp>
          {finishedByConsole(item) && (
            <Actions>
              <Button tone="plain" onClick={() => editItem(item.id, stillPlaying)}>
                {t().play.stillPlaying}
              </Button>
            </Actions>
          )}
        </TitleRow>
      );
    }}
  </Groups>
);

function Finished({ games }: { games: MediaItem[] }) {
  const done = games.filter((g) => g.status !== "dropped").sort((a, b) => (finishedAt(b) ?? "").localeCompare(finishedAt(a) ?? ""));
  const dropped = games.filter((g) => g.status === "dropped").sort(byWarmth);
  if (!done.length && !dropped.length) return <NoGames title={t().play.finishedEmptyTitle}>{t().play.finishedEmpty}</NoGames>;
  return (
    <>
      {done.length > 0 && <FinishedRows list={done} />}
      {dropped.length > 0 && (
        <>
          <SectionTitle>{t().common.putDown}</SectionTitle>
          <BacklogRows list={dropped} />
        </>
      )}
    </>
  );
}

const NoGames = ({ title, children }: { title: string; children: ReactNode }) => (
  <EmptyPage title={title} action={<Button onClick={() => openDialog({ type: "add", category: "games" })}>{t().play.addGame}</Button>}>
    {children}
  </EmptyPage>
);

const TABS = { playing: Playing, complete: Goals, backlog: Backlog, finished: Finished } as const;

/** A finished game is in one place: under Finished, or on the 100% page while you are still after the rest. */
export const BELONGS: Record<keyof typeof TABS, (g: MediaItem) => boolean> = {
  playing: (g) => g.status === "active",
  complete: (g) => aimsFor100(g) && !isComplete100(g) && (g.status === "active" || g.status === "finished"),
  backlog: (g) => g.status === "queued",
  finished: (g) => isComplete100(g) || (g.status === "finished" && !aimsFor100(g)) || g.status === "dropped",
};

const MAC = "Mac";
/** In the backlog the question is where a game could be played, not where it was. */
const couldRun = (g: MediaItem, platform: string): boolean =>
  platform === MAC ? g.deck?.mac === true : isOn(g, platform as Platform) || (platform === "Steam Deck" && ["well", "tweaks"].includes(deckVerdict(g) ?? ""));

export function Play() {
  const tab = useUi((s) => (s.route.section === "play" ? s.route.tab : "playing"));
  const all = useItems(isGame);
  const games = all.filter(BELONGS[tab]);
  // Only the platforms with games on them.
  const fits = tab === "backlog" ? couldRun : (g: MediaItem, p: string): boolean => isOn(g, p as Platform);
  const platforms = [...PLATFORMS, ...(tab === "backlog" ? [MAC] : [])].filter((p) => all.some((g) => isOn(g, p as Platform)) || games.some((g) => fits(g, p)));
  const people = withOptions(games);
  const [platform, setPlatform] = useFilter<string>("platform", ["all", ...platforms, ...people.map((p) => p.value)]);
  const Tab = TABS[tab];
  return (
    <>
      {all.length > 0 && (
        <Toolbar>
          <FindButton />
          {platforms.length + people.length > 0 && <Select
            narrow
            label={t().common.platform}
            value={platform}
            onChange={setPlatform}
            options={[{ value: "all", label: t().play.allPlatforms, count: games.length }, ...platforms.map((p) => ({ value: p as string, label: p === MAC ? MAC : platformName(p as Platform), count: games.filter((g) => fits(g, p)).length })), ...people]}
          />}
        </Toolbar>
      )}
      <Tab platform={platform} games={platform === "all" ? games : games.filter((g) => isWith(g, platform) ?? fits(g, platform))} />
    </>
  );
}
