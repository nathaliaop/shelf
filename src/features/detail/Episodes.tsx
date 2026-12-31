"use client";

import { useState } from "react";
import { everyone, togglePerson } from "@/domain/company";
import { addSeason, toggleEpisode } from "@/domain/mutations";
import { currentRun, currentSeason, hasAired, seasonsOf, UNDATED } from "@/domain/progress";
import type { MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { airLabel, episodeTitle } from "@/i18n/format";
import { useLibrary, useToday } from "@/features/shared/hooks";
import { useSeasonAbout } from "@/services/about";
import { useTranslated } from "@/services/translate";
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

/** Drawn only when opened, so only what is read is translated. */
const Story = ({ text }: { text: string }) => <p className={css.story}>{useTranslated(text)}</p>;

/** Who was there for this one. Everyone you wrote before is a tap away. */
function EpisodeCompany({ item, episode, name }: { item: MediaItem; episode: string; name: string }) {
  const known = everyone(useLibrary());
  const [adding, setAdding] = useState(false);
  const [person, setPerson] = useState("");
  const there = item.episodeWith[episode] ?? [];
  const toggle = (who: string): void => editItem(item.id, togglePerson(episode, who));
  return (
    <div className={css.company} role="group" aria-label={`${t().detail.with}: ${name}`}>
      {known.map((who) => (
        <button key={who} type="button" aria-pressed={there.includes(who)} onClick={() => toggle(who)}>
          {t().describe.withPerson(who)}
        </button>
      ))}
      {adding ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const who = person.trim();
            if (who && !there.includes(who)) toggle(who);
            setPerson("");
            setAdding(false);
          }}
        >
          <input
            autoFocus
            enterKeyHint="done"
            aria-label={t().detail.with}
            placeholder={t().detail.with}
            value={person}
            onChange={(e) => setPerson(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setPerson("");
                setAdding(false);
              }
            }}
            onBlur={() => {
              const who = person.trim();
              if (who && !there.includes(who)) toggle(who);
              setPerson("");
              setAdding(false);
            }}
          />
        </form>
      ) : (
        <button type="button" data-new="" onClick={() => setAdding(true)}>
          + {t().detail.person}
        </button>
      )}
    </div>
  );
}

export function Episodes({ item }: { item: MediaItem }) {
  const now = useToday();
  const seasons = seasonsOf(item);
  const [picked, setPicked] = useState<number | null>(null);
  /** The episode whose story is open. */
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const season = picked ?? currentSeason(item);
  const seen = new Map(currentRun(item)?.watched.map((w) => [w.episodeId, w.at]));
  const episodes = item.episodes.filter((e) => e.season === season);
  // Seasons with air dates came from TMDB or AniList, which bring the next ones too.
  const byHand = !item.externalId && !item.episodes.some((e) => e.airDate);
  const about = useSeasonAbout(item, season ?? 0, episodes.filter((e) => hasAired(e, now)).map((e) => e.number));
  if (!item.episodes.length) return <SeasonForm item={item} />;
  return (
    <div className={css.stack}>
      {seasons.length > 1 && <Filters label={t().detail.season} value={String(season)} onChange={(v) => setPicked(Number(v))} options={seasons.map((s) => ({ value: String(s), label: t().detail.seasonN(s) }))} />}
      <ul>
        {episodes.map((e) => {
          const at = seen.get(e.id);
          const aired = hasAired(e, now);
          const story = about[e.number];
          const more = Boolean(story) || aired || seen.has(e.id);
          const name = `${e.number}. ${episodeTitle(e)}`;
          return (
            <li key={e.id} className={css.goal} data-story={more ? "" : undefined}>
              <CheckBox checked={seen.has(e.id)} disabled={!aired && !seen.has(e.id)} onChange={() => editItem(item.id, toggleEpisode(e.id, now))}>
                {more ? <span className="visually-hidden">{name}</span> : name}
              </CheckBox>
              {/* The story could spoil it, so it waits to be asked for, along with who was there. */}
              {more && (
                <button type="button" className={css.name} data-seen={seen.has(e.id) || undefined} aria-expanded={open === e.id} onClick={() => setOpen(open === e.id ? null : e.id)}>
                  {name} <span className={css.chevron} aria-hidden="true" />
                </button>
              )}
              <span className={css.when}>{at ? airLabel(at, now) : aired ? `${e.mins}m` : e.airDate === UNDATED ? t().detail.noDate : t().detail.airs(airLabel(e.airDate ?? now, now))}</span>
              {story && open === e.id && <Story text={story} />}
              {open === e.id && (aired || seen.has(e.id)) && <EpisodeCompany item={item} episode={e.id} name={name} />}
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
