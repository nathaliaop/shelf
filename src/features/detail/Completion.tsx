"use client";

import { useState } from "react";
import { isGame } from "@/domain/kinds";
import { addGoal, removeGoal, settleCompletion, toggleAchievement, toggleGoal } from "@/domain/mutations";
import { aimsFor100, completion, isComplete100, openRun, totalMins } from "@/domain/progress";
import type { Achievement, MediaItem } from "@/domain/types";
import { hoursByPlatform } from "@/features/shared/describe";
import { useToday } from "@/features/shared/hooks";
import { ProgressLine } from "@/features/shared/ProgressLine";
import { RunsOn } from "@/features/shared/RunsOn";
import { t } from "@/i18n";
import { hours, percentText, shortDate } from "@/i18n/format";
import { useAbout } from "@/services/about";
import { editItem } from "@/store/shelfStore";
import { Button, IconButton } from "@/ui/Button";
import { TextArea, TextField } from "@/ui/controls";
import { CheckBox, Stamp } from "@/ui/marks";
import { HoursButton } from "./HoursButton";
import { Log } from "./Runs";
import { About } from "./About";
import css from "./ItemSheet.module.css";

function Goals({ item }: { item: MediaItem }) {
  const now = useToday();
  return item.checklist.map((goal) => (
    <li key={goal.id} className={css.goal}>
      <CheckBox checked={goal.done} onChange={() => editItem(item.id, toggleGoal(goal.id, now))}>
        {goal.label}
      </CheckBox>
      <IconButton icon="close" label={t().detail.removeGoal(goal.label)} onClick={() => editItem(item.id, removeGoal(goal.id, now))} />
    </li>
  ));
}

function AddGoal({ item, placeholder }: { item: MediaItem; placeholder: string }) {
  const now = useToday();
  const [label, setLabel] = useState("");
  return (
    <form
      className={css.inline}
      onSubmit={(e) => {
        e.preventDefault();
        if (!label.trim()) return;
        editItem(item.id, addGoal(label.trim(), now));
        setLabel("");
      }}
    >
      <TextField label={t().detail.addOne} placeholder={placeholder} value={label} onChange={(e) => setLabel(e.target.value)} />
      <Button type="submit">{t().common.add}</Button>
    </form>
  );
}

function AchievementRows({ item, list }: { item: MediaItem; list: Achievement[] }) {
  const now = useToday();
  return list.map((a) => (
    <li key={a.id} className={css.goal}>
      <CheckBox checked={a.unlocked} onChange={() => editItem(item.id, toggleAchievement(a.id, now))}>
        {a.iconUrl && <img className={css.icon} src={a.iconUrl} alt="" loading="lazy" referrerPolicy="no-referrer" />}
        {a.name}
        <small>{a.description || t().detail.hidden}</small>
      </CheckBox>
      <span className={css.when}>{a.unlockedAt ? shortDate(a.unlockedAt) : a.rarity !== null ? percentText(a.rarity) : ""}</span>
    </li>
  ));
}

/** Everything the 100% is made of in one list: your goals, then achievements, easiest first. Unlocked ones fold away. */
function HundredList({ item }: { item: MediaItem }) {
  const byRarity = [...item.achievements].sort((a, b) => (b.rarity ?? 0) - (a.rarity ?? 0));
  const done = byRarity.filter((a) => a.unlocked);
  const partial = item.achievementTotals && item.achievementTotals.total > item.achievements.length;
  return (
    <section className={css.stack}>
      <ul>
        <Goals item={item} />
        <AchievementRows item={item} list={byRarity.filter((a) => !a.unlocked)} />
      </ul>
      {done.length > 0 && (
        <details className={css.done}>
          <summary>{t().detail.unlockedN(done.length)}</summary>
          <ul>
            <AchievementRows item={item} list={done} />
          </ul>
        </details>
      )}
      {partial && <p className={css.soft}>{t().detail.partial(item.achievements.length, item.achievementTotals!.total)}</p>}
      <AddGoal item={item} placeholder={t().detail.goalPlaceholder} />
    </section>
  );
}

function PlayTime({ item }: { item: MediaItem }) {
  const split = hoursByPlatform(item);
  const mins = totalMins(item);
  const since = openRun(item)?.startedAt;
  const canLog = item.status === "active" || item.status === "finished";
  if (!mins && !canLog && !item.deck) return null;
  return (
    <div className={css.row}>
      {mins > 0 && <Stamp>{hours(mins)}</Stamp>}
      {split && <span>{split}</span>}
      {since && <span>{t().describe.since(shortDate(since))}</span>}
      <RunsOn item={item} />
      {canLog && <HoursButton item={item} />}
    </div>
  );
}

const NEXT = 3;
/** The few things nearest at hand on the way to 100%: your own goals, then what most players have. */
function NearBy({ item, onAll }: { item: MediaItem; onAll: () => void }) {
  const now = useToday();
  const goals = item.checklist.filter((g) => !g.done).slice(0, NEXT);
  const list = item.achievements.filter((a) => !a.unlocked).sort((a, b) => (b.rarity ?? 0) - (a.rarity ?? 0));
  if (!goals.length && !list.length) return null;
  return (
    <section>
      <h3>{t().detail.nearBy}</h3>
      <ul>
        {goals.map((goal) => (
          <li key={goal.id} className={css.goal}>
            <CheckBox checked={false} onChange={() => editItem(item.id, toggleGoal(goal.id, now))}>
              {goal.label}
            </CheckBox>
          </li>
        ))}
        <AchievementRows item={item} list={list.slice(0, NEXT - goals.length)} />
      </ul>
      <button type="button" className={css.all} onClick={onAll}>
        {t().detail.seeAll}
      </button>
    </section>
  );
}

/** A note stuck to the page, written on right there. */
function Missables({ item }: { item: MediaItem }) {
  const [text, setText] = useState(item.missables);
  return (
    <div className={css.sticky}>
      <TextArea
        label={t().detail.doNotMiss}
        placeholder={t().detail.doNotMissPlaceholder}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => text !== item.missables && editItem(item.id, (i) => ({ ...i, missables: text.trim() }))}
      />
    </div>
  );
}

/** The list has a tab of its own, so a game you play just for fun does not open on it. */
export const hasAchievements = (item: MediaItem): boolean => isGame(item) && (aimsFor100(item) || isComplete100(item) || item.achievements.length > 0 || item.checklist.length > 0);

export function Achievements({ item }: { item: MediaItem }) {
  const now = useToday();
  const measured = completion(item);
  return (
    <div className={css.stack}>
      <ProgressLine progress={measured} title={item.title} />
      <HundredList item={item} />
      {!measured && (aimsFor100(item) || item.completedAt) && (
        <CheckBox checked={item.completedAt !== null} onChange={() => editItem(item.id, (i) => settleCompletion(now)({ ...i, completedAt: i.completedAt ? null : now }))}>
          {t().detail.didEverything}
        </CheckBox>
      )}
    </div>
  );
}

/** All there is about a game on one page: what it is, how far you are, what comes next and every time you played it. */
export function Completion({ item, onAchievements }: { item: MediaItem; onAchievements: () => void }) {
  const about = useAbout(item);
  return (
    <div className={css.stack}>
      <About text={about} />
      <PlayTime item={item} />
      {(aimsFor100(item) || isComplete100(item)) && <ProgressLine progress={completion(item)} title={item.title} />}
      <div className={css.pair}>
        {hasAchievements(item) && <NearBy item={item} onAll={onAchievements} />}
        {(item.status !== "finished" || item.missables) && <Missables item={item} />}
      </div>
      <Log item={item} />
    </div>
  );
}
