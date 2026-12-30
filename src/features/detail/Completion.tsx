"use client";

import { useState } from "react";
import { isGame } from "@/domain/kinds";
import { addGoal, removeGoal, settleCompletion, toggleAchievement, toggleGoal } from "@/domain/mutations";
import { aimsFor100, completion, isComplete100, totalMins } from "@/domain/progress";
import type { Achievement, MediaItem } from "@/domain/types";
import { hoursByPlatform } from "@/features/shared/describe";
import { useToday } from "@/features/shared/hooks";
import { ProgressLine } from "@/features/shared/ProgressLine";
import { RunsOn } from "@/features/shared/RunsOn";
import { t } from "@/i18n";
import { hours, percentText, shortDate } from "@/i18n/format";
import { editItem } from "@/store/shelfStore";
import { Button, IconButton } from "@/ui/Button";
import { TextArea, TextField } from "@/ui/controls";
import { CheckBox, Stamp } from "@/ui/marks";
import { HoursButton } from "./HoursButton";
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
  const canLog = item.status === "active" || item.status === "finished";
  if (!mins && !canLog) return null;
  return (
    <div className={css.row}>
      {mins > 0 && <Stamp>{hours(mins)}</Stamp>}
      {split && <span>{split}</span>}
      {canLog && <HoursButton item={item} />}
    </div>
  );
}

function Missables({ item }: { item: MediaItem }) {
  const [text, setText] = useState(item.missables);
  return (
    <TextArea
      label={t().detail.doNotMiss}
      placeholder={t().detail.doNotMissPlaceholder}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => text !== item.missables && editItem(item.id, (i) => ({ ...i, missables: text.trim() }))}
    />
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

export function Completion({ item }: { item: MediaItem }) {
  return (
    <div className={css.stack}>
      <PlayTime item={item} />
      <RunsOn item={item} />
      {(aimsFor100(item) || isComplete100(item)) && <ProgressLine progress={completion(item)} title={item.title} />}
      {(item.status !== "finished" || item.missables) && <Missables item={item} />}
    </div>
  );
}
