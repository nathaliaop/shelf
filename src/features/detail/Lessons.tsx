"use client";

import { useState } from "react";
import { addLine, endOfModule, linesOf, numbered, type Line } from "@/domain/lessons";
import { reachUnit } from "@/domain/mutations";
import { currentRun, progressOf, totalMins } from "@/domain/progress";
import type { MediaItem } from "@/domain/types";
import { useToday } from "@/features/shared/hooks";
import { lineNumber } from "@/features/shared/LessonsField";
import { ProgressLine } from "@/features/shared/ProgressLine";
import { t } from "@/i18n";
import { editItem } from "@/store/shelfStore";
import { Button, IconButton } from "@/ui/Button";
import { BareInput } from "@/ui/controls";
import { CheckBox } from "@/ui/marks";
import css from "./ItemSheet.module.css";

/** The name of one more line, written where it will stay. A blank one is just its number. */
function NewLine({ kind, onAdd }: { kind: Line["kind"]; onAdd: (name: string) => void }) {
  const [name, setName] = useState("");
  return (
    <form
      className={css.newLine}
      onSubmit={(e) => {
        e.preventDefault();
        onAdd(name.trim());
        setName("");
      }}
    >
      <BareInput label={t().watch[kind === "module" ? "aModule" : "aLesson"]} placeholder={t().watch.lessonPlaceholder} autoFocus value={name} onChange={(e) => setName(e.target.value)} />
      <Button type="submit">{t().common.save}</Button>
    </form>
  );
}

/** A course's lessons, ticked in order. With modules, each has a plus of its own; without, there is one at the end. */
export function Lessons({ item }: { item: MediaItem }) {
  const now = useToday();
  /** The module being written into, by its line. "end" is a lesson of no module. */
  const [writing, setWriting] = useState<number | "end" | "module" | null>(null);
  const done = currentRun(item)?.progress ?? 0;
  const written = linesOf(item);
  const lines = numbered(written);
  const toggle = (where: number | "end" | "module"): void => setWriting(writing === where ? null : where);
  const addLesson = (name: string, at?: number): void => editItem(item.id, addLine({ kind: "lesson", name }, at));
  return (
    <div className={css.stack}>
      <ProgressLine progress={progressOf(item)} mins={totalMins(item)} title={item.title} />
      {lines.length > 0 && (
        <ul>
          {lines.map(({ kind, name, number }, i) => {
            const title = name || lineNumber(kind, number);
            const module = written.findLastIndex((line, at) => at <= i && line.kind === "module");
            const last = module >= 0 && endOfModule(written, module) === i + 1;
            return (
              <li key={`${kind}${number}`}>
                {kind === "module" ? (
                  <div className={css.module}>
                    <h3>{title}</h3>
                    <IconButton icon="plus" label={t().watch.lessonIn(title)} aria-expanded={writing === i} onClick={() => toggle(i)} />
                  </div>
                ) : (
                  <div className={css.goal}>
                    <CheckBox checked={number <= done} disabled={item.status === "finished"} onChange={() => editItem(item.id, reachUnit(number <= done ? number - 1 : number, now))}>
                      {title}
                    </CheckBox>
                  </div>
                )}
                {last && writing === module && <NewLine kind="lesson" onAdd={(text) => addLesson(text, i + 1)} />}
              </li>
            );
          })}
        </ul>
      )}
      {writing === "end" && <NewLine kind="lesson" onAdd={(text) => addLesson(text)} />}
      {writing === "module" && (
        <NewLine
          kind="module"
          onAdd={(name) => {
            editItem(item.id, addLine({ kind: "module", name }));
            // Its first lesson comes next.
            setWriting(lines.length);
          }}
        />
      )}
      <div className={css.row}>
        {!written.some((line) => line.kind === "module") && (
          <Button tone="plain" icon="plus" aria-expanded={writing === "end"} onClick={() => toggle("end")}>
            {t().watch.aLesson}
          </Button>
        )}
        <Button tone="plain" icon="plus" aria-expanded={writing === "module"} onClick={() => toggle("module")}>
          {t().watch.aModule}
        </Button>
      </div>
    </div>
  );
}
