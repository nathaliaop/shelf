"use client";

import { useState, type ReactNode } from "react";
import { reachMinute, reachPercent, reachUnitIn, type ItemEdit } from "@/domain/mutations";
import { KINDS } from "@/domain/kinds";
import { currentRun, placeUnit, progressOf } from "@/domain/progress";
import type { MediaItem } from "@/domain/types";
import { ClockInputs, isSet, minutesIn, NO_CLOCK } from "@/features/shared/ClockInputs";
import { editReading } from "@/features/shared/editReading";
import { useFilter, useToday } from "@/features/shared/hooks";
import { t } from "@/i18n";
import { Button } from "@/ui/Button";
import { BareInput } from "@/ui/controls";
import { Select } from "@/ui/Select";
import css from "./PlaceButton.module.css";

interface FormProps {
  item: MediaItem;
  onSave: (edit: ItemEdit | null) => void;
}

export const PlaceForm = ({ onSubmit, children }: { onSubmit: () => void; children: ReactNode }) => (
  <form
    className={css.place}
    onSubmit={(e) => {
      e.preventDefault();
      onSubmit();
    }}
  >
    {children}
    <Button type="submit">{t().common.save}</Button>
  </form>
);

function NumberPlace({ item, onSave, percent }: FormProps & { percent: boolean }) {
  const now = useToday();
  const [place, setPlace] = useState("");
  const [total, setTotal] = useState("");
  const unit = KINDS[item.kind].unit;
  const longer = !percent && item.totalUnits !== null && Number(place) > item.totalUnits;
  const was = percent ? (progressOf(item)?.percent ?? 0) : (currentRun(item)?.progress ?? 0);
  return (
    <PlaceForm onSubmit={() => onSave(place ? (percent ? reachPercent(Number(place), now) : reachUnitIn(Number(place), Number(total) || null, now)) : null)}>
      <BareInput
        type="number"
        inputMode="numeric"
        min={0}
        max={percent ? 100 : undefined}
        step={1}
        autoFocus
        label={percent ? t().read.nowAtPercent : t().read.nowOn}
        placeholder={String(was)}
        value={place}
        onChange={(e) => setPlace(e.target.value)}
      />
      {percent && <span className={css.word}>%</span>}
      {longer && unit && (
        <div className={css.length}>
          <span className={css.word}>{t().read.longerCopy}</span>
          <BareInput type="number" inputMode="numeric" min={Number(place)} step={1} label={t().units[unit.name].total} placeholder={String(item.totalUnits)} value={total} onChange={(e) => setTotal(e.target.value)} />
        </div>
      )}
    </PlaceForm>
  );
}

const SIDES = ["in", "left"] as const;

/** Some players say how far in you are, others how much is left. Asks for the length only while nobody has said it. */
function TimePlace({ item, onSave }: FormProps) {
  const now = useToday();
  const [side, setSide] = useFilter("audiobook-side", SIDES);
  const [place, setPlace] = useState(NO_CLOCK);
  const [length, setLength] = useState(NO_CLOCK);
  const longer = side === "in" && item.audioMins !== null && minutesIn(place) > item.audioMins;
  const save = (): void => {
    if (!isSet(place)) return onSave(null);
    const whole = (longer || !item.audioMins ? minutesIn(length) : 0) || item.audioMins;
    const at = side === "left" ? Math.max(0, (whole ?? 0) - minutesIn(place)) : minutesIn(place);
    onSave((i) => reachMinute(at, now)({ ...i, audioMins: whole }));
  };
  return (
    <PlaceForm onSubmit={save}>
      <ClockInputs name={t().read.audiobookAt} value={place} onChange={setPlace} autoFocus />
      <Select bare label={t().read.countedFrom} value={side} onChange={setSide} options={SIDES.map((value) => ({ value, label: t().read.sides[value] }))} />
      {(longer || !item.audioMins) && (
        <div className={css.length}>
          <span className={css.word}>{longer ? t().read.longerCopy : t().read.wholeBook}</span>
          <ClockInputs name={t().read.wholeBook} value={length} onChange={setLength} required={side === "left"} />
        </div>
      )}
    </PlaceForm>
  );
}

/** Asks where you stopped the way your copy says it: a page, Kindle's percentage or an audiobook's time. The end finishes the book. */
export function PlaceButton({ item }: { item: MediaItem }) {
  const [open, setOpen] = useState(false);
  const unit = placeUnit(item);
  if (!open) return <Button onClick={() => setOpen(true)}>{unit === "pages" ? t().read.update : t().read.updateAt}</Button>;
  const save = (edit: ItemEdit | null): void => {
    if (edit) editReading(item, edit);
    setOpen(false);
  };
  return (
    <div className={css.wrap} onKeyDown={(e) => e.key === "Escape" && !e.defaultPrevented && setOpen(false)}>
      {unit === "minutes" ? <TimePlace item={item} onSave={save} /> : <NumberPlace item={item} onSave={save} percent={unit === "percent"} />}
    </div>
  );
}
