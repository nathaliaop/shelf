"use client";

import { useState } from "react";
import { endOfModule, linesOf, numbered, withLines, type Line } from "@/domain/lessons";
import type { MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { Button, IconButton } from "@/ui/Button";
import { BareInput } from "@/ui/controls";
import { cx } from "@/ui/cx";
import css from "./LessonsField.module.css";

export const lineNumber = (kind: Line["kind"], n: number): string => (kind === "module" ? t().watch.module(n) : t().watch.lesson(n));

/** A course's lessons, and modules over them for the courses that have any. With modules, each has its own plus, so a lesson always lands where it was asked for. A line left blank is just its number. */
export function LessonsField({ item, onChange }: { item: MediaItem; onChange: (patch: Partial<MediaItem>) => void }) {
  const lines = linesOf(item);
  // The line just added is ready to be typed in. The ones that were there are not.
  const [added, setAdded] = useState<{ at: number; times: number }>({ at: -1, times: 0 });
  const set = (next: Line[]): void => onChange(withLines(next));
  const add = (kind: Line["kind"], at = lines.length): void => {
    setAdded({ at, times: added.times + 1 });
    set([...lines.slice(0, at), { kind, name: "" }, ...lines.slice(at)]);
  };
  return (
    <div className={css.lessons} role="group" aria-label={t().detail.lessons}>
      {lines.length > 0 && (
        <ul>
          {numbered(lines).map(({ kind, name, number }, i) => (
            <li key={i === added.at ? `new-${added.times}` : i} className={cx(kind === "module" && css.module)}>
              <BareInput
                label={lineNumber(kind, number)}
                autoFocus={i === added.at}
                value={name}
                onChange={(e) => set(lines.map((old, at) => (at === i ? { ...old, name: e.target.value } : old)))}
                onKeyDown={(e) => {
                  if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                  e.preventDefault();
                  add("lesson", i + 1);
                }}
              />
              {kind === "module" && <IconButton icon="plus" label={t().watch.lessonIn(name || lineNumber(kind, number))} onClick={() => add("lesson", endOfModule(lines, i))} />}
              <IconButton icon="trash" label={t().detail.removeGoal(name || lineNumber(kind, number))} onClick={() => set(lines.filter((_, at) => at !== i))} />
            </li>
          ))}
        </ul>
      )}
      <div className={css.buttons}>
        {!lines.some((line) => line.kind === "module") && (
          <Button tone="plain" icon="plus" onClick={() => add("lesson")}>
            {t().watch.aLesson}
          </Button>
        )}
        <Button tone="plain" icon="plus" onClick={() => add("module")}>
          {t().watch.aModule}
        </Button>
      </div>
    </div>
  );
}
