"use client";

import { useState } from "react";
import { KINDS } from "@/domain/kinds";
import { logUnits, reachPercent, reachUnitIn, switchCopy } from "@/domain/mutations";
import { favoriteQuote } from "@/domain/highlights";
import { followsReader } from "@/domain/reader";
import { currentRun, copiesOf, openRun, placeUnit, progressOf, totalMins } from "@/domain/progress";
import type { MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { useToday } from "@/features/shared/hooks";
import { copyName } from "@/features/shared/describe";
import { editReading } from "@/features/shared/editReading";
import { PlaceButton } from "@/features/shared/PlaceButton";
import { ProgressLine } from "@/features/shared/ProgressLine";
import { useBookAbout } from "@/services/about";
import { editItem } from "@/store/shelfStore";
import { Button } from "@/ui/Button";
import { Fields, NumberField } from "@/ui/controls";
import { Select } from "@/ui/Select";
import { StickyNote } from "@/ui/marks";
import quoteCss from "@/features/quotes/Quotes.module.css";
import { Log } from "./Runs";
import { About } from "./About";
import css from "./ItemSheet.module.css";

function PrecisePlace({ item }: { item: MediaItem }) {
  const now = useToday();
  const run = openRun(item);
  const unit = KINDS[item.kind].unit;
  const percent = placeUnit(item) === "percent";
  const was = percent ? (progressOf(item)?.percent ?? null) : (run?.progress ?? null);
  const [place, setPlace] = useState(was);
  const [total, setTotal] = useState<number | null>(null);
  const longer = !percent && item.totalUnits !== null && (place ?? 0) > item.totalUnits;
  const [volume, setVolume] = useState<number | null>(item.currentVolume);
  if (!run || !unit) return null;
  const save = (): void => {
    editReading(
      item,
      (i) => {
        const moved = place === was ? i : (percent ? reachPercent(place ?? 0, now) : reachUnitIn(place ?? 0, total, now))(i);
        // Time follows the pages. A correction is made in the log of readings.
        return { ...moved, currentVolume: volume };
      });
  };
  return (
    <form
      className={css.form}
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <h3>{t().detail.exactPlace}</h3>
      <Fields>
        <NumberField label={percent ? t().read.nowAtPercent : t().units[unit.name].field} value={place} onChange={setPlace} />
        {longer && <NumberField label={t().units[unit.name].total} hint={t().read.longerCopy} value={total} onChange={setTotal} />}
        {item.kind === "manga" && <NumberField label={t().detail.volume} value={volume} onChange={setVolume} />}
      </Fields>
      <Button type="submit">{t().common.save}</Button>
    </form>
  );
}

export function ReadingProgress({ item }: { item: MediaItem }) {
  const now = useToday();
  const unit = KINDS[item.kind].unit;
  const run = currentRun(item);
  const quote = favoriteQuote(item);
  const copies = copiesOf(item);
  const about = useBookAbout(item);
  if (!unit) return null;
  return (
    <div className={css.stack}>
      {quote && (
        <StickyNote>
          <span className={quoteCss.favorite}>“{quote.text}”</span>
        </StickyNote>
      )}
      <ProgressLine progress={progressOf(item)} mins={totalMins(item)} title={item.title} />
      <About text={about} />
      {item.status === "active" && unit.step && (
        <div className={css.row}>
          <Button onClick={() => editReading(item, logUnits(1, now))}>
            +{t().units[unit.name].count(1)}
          </Button>
          <Button tone="plain" disabled={!run?.progress} onClick={() => editItem(item.id, logUnits(-1, now, 0))}>
            -1
          </Button>
        </div>
      )}
      {item.status === "active" && copies.length > 1 && (
        <Select
          label={t().read.goingOnIn}
          value={copyName(copies[0]!)}
          onChange={(name) => editItem(item.id, switchCopy(copies.find((c) => copyName(c) === name)!))}
          options={copies.map(copyName).sort().map((value) => ({ value, label: value }))}
        />
      )}
      {/* Remount when the run changes so the form never shows stale numbers. */}
      {followsReader(item) ? (
        item.status === "active" && <p className={css.soft}>{t().reader.follows}</p>
      ) : placeUnit(item) === "minutes" ? (
        item.status === "active" && (
          <div className={css.row}>
            <PlaceButton item={item} />
          </div>
        )
      ) : (
        <PrecisePlace key={`${item.format}-${run?.id}-${run?.progress}-${run?.percent}-${run?.timeMins}`} item={item} />
      )}
      <Log item={item} />
    </div>
  );
}
