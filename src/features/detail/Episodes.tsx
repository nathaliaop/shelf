"use client";

import { useState } from "react";
import { addSeason, toggleEpisode } from "@/domain/mutations";
import { currentRun, currentSeason, hasAired, seasonsOf, UNDATED } from "@/domain/progress";
import type { MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { airLabel, episodeTitle } from "@/i18n/format";
import { useToday } from "@/features/shared/hooks";
import { editItem } from "@/store/shelfStore";
import { Button } from "@/ui/Button";
import { Fields, Filters, NumberField } from "@/ui/controls";
import { CheckBox } from "@/ui/marks";
import css from "./ItemSheet.module.css";

function SeasonForm({ item }: { item: MediaItem }) {
  const [season, setSeason] = useState<number | null>((seasonsOf(item).at(-1) ?? 0) + 1);
  const [count, setCount] = useState<number | null>(10);
  const [mins, setMins] = useState<number | null>(item.episodes.at(-1)?.mins ?? (item.kind === "tv" ? 45 : 24));
  return (
    <form
      className={css.form}
      onSubmit={(e) => {
        e.preventDefault();
        if (season && count) editItem(item.id, addSeason(season, Math.min(count, 500), mins ?? 0));
      }}
    >
      <h3>{t().detail.writeSeason}</h3>
      <Fields>
        <NumberField label={t().detail.season} min={1} value={season} onChange={setSeason} />
        <NumberField label={t().detail.episodes} min={1} value={count} onChange={setCount} />
        <NumberField label={t().detail.minutesEach} value={mins} onChange={setMins} />
      </Fields>
      <Button type="submit">{t().detail.writeIn}</Button>
    </form>
  );
}

export function Episodes({ item }: { item: MediaItem }) {
  const now = useToday();
  const seasons = seasonsOf(item);
  const [picked, setPicked] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const season = picked ?? currentSeason(item);
  const seen = new Map(currentRun(item)?.watched.map((w) => [w.episodeId, w.at]));
  const episodes = item.episodes.filter((e) => e.season === season);
  // Seasons with air dates came from TMDB or AniList, which bring the next ones too.
  const byHand = !item.externalId && !item.episodes.some((e) => e.airDate);
  if (!item.episodes.length) return <SeasonForm item={item} />;
  return (
    <div className={css.stack}>
      {seasons.length > 1 && <Filters label={t().detail.season} value={String(season)} onChange={(v) => setPicked(Number(v))} options={seasons.map((s) => ({ value: String(s), label: t().detail.seasonN(s) }))} />}
      <ul>
        {episodes.map((e) => {
          const at = seen.get(e.id);
          const aired = hasAired(e, now);
          return (
            <li key={e.id} className={css.goal}>
              <CheckBox checked={seen.has(e.id)} disabled={!aired && !seen.has(e.id)} onChange={() => editItem(item.id, toggleEpisode(e.id, now))}>
                {e.number}. {episodeTitle(e)}
              </CheckBox>
              <span className={css.when}>{at ? airLabel(at, now) : aired ? `${e.mins}m` : e.airDate === UNDATED ? t().detail.noDate : t().detail.airs(airLabel(e.airDate ?? now, now))}</span>
            </li>
          );
        })}
      </ul>
      {byHand && !adding && (
        <Button className={css.row} tone="plain" onClick={() => setAdding(true)}>
          {t().detail.addSeason}
        </Button>
      )}
      {byHand && adding && <SeasonForm item={item} />}
    </div>
  );
}
