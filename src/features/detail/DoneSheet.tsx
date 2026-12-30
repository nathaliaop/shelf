"use client";

import { useState } from "react";
import { isGame } from "@/domain/kinds";
import { setHoursOn, updateRun } from "@/domain/mutations";
import { aimsFor100, bringsHours, currentRun, isComplete100, minsOn } from "@/domain/progress";
import type { MediaItem, Run } from "@/domain/types";
import { useLibrary, useToday } from "@/features/shared/hooks";
import { t } from "@/i18n";
import { editItem, setGoal100 } from "@/store/shelfStore";
import { closeDialog } from "@/store/uiStore";
import { Button } from "@/ui/Button";
import { TextArea, TextField } from "@/ui/controls";
import { CheckBox } from "@/ui/marks";
import { Sheet } from "@/ui/Sheet";

function DoneForm({ item, run }: { item: MediaItem; run: Run }) {
  const [notes, setNotes] = useState(run.notes);
  const [hundred, setHundred] = useState(aimsFor100(item));
  const now = useToday();
  /** Nothing sends the hours of this one, so the end is when to write them. */
  const platform = isGame(item) && !bringsHours(item) ? item.platform : null;
  const known = platform ? minsOn(item, platform) : 0;
  const [played, setPlayed] = useState(known ? String(Math.round(known / 6) / 10) : "");
  return (
    <Sheet title={t().detail.doneTitle(item.title)} onClose={closeDialog}>
      <form
        style={{ display: "grid", gap: 14 }}
        onSubmit={(e) => {
          e.preventDefault();
          editItem(item.id, updateRun(run.id, { notes: notes.trim() }));
          if (platform && played) editItem(item.id, setHoursOn(platform, Math.round(Number(played) * 60), now));
          if (hundred !== aimsFor100(item)) setGoal100(item.id, hundred);
          closeDialog();
        }}
      >
        {platform && <TextField type="number" inputMode="decimal" min={0} max={99_999} step="any" label={t().detail.totalHours} value={played} onChange={(e) => setPlayed(e.target.value)} />}
        <TextArea label={t().detail.notes} placeholder={t().detail.doneNotes} value={notes} onChange={(e) => setNotes(e.target.value)} />
        {isGame(item) && !isComplete100(item) && (
          <CheckBox checked={hundred} onChange={() => setHundred(!hundred)}>
            {t().detail.stillHundred}
          </CheckBox>
        )}
        <Button type="submit">{t().common.save}</Button>
      </form>
    </Sheet>
  );
}

/** Opens when a book or a game ends, to ask what you thought. The date writes itself. It is finished already: closing this loses nothing. */
export function DoneSheet({ id }: { id: string }) {
  const item = useLibrary().items.find((i) => i.id === id);
  const run = item && currentRun(item);
  return run ? <DoneForm item={item} run={run} /> : null;
}
