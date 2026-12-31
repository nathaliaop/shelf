"use client";

import { useEffect, useRef, useState } from "react";
import { BOOK_KINDS, isBook, isCourse, isGame, isManga, isMovie, isTypedIn, KINDS } from "@/domain/kinds";
import { GAME_FORMATS, MEDIA_KINDS, PLATFORMS } from "@/domain/schema";
import { isIn, placeUnit } from "@/domain/progress";
import type { Format, MediaItem, MediaKind, Platform } from "@/domain/types";
import { t } from "@/i18n";
import { platformName } from "@/i18n/format";
import { lookupAudioMins } from "@/services/audiobooks";
import { Fields, NumberField, optionsOf, TextField, type Option } from "@/ui/controls";
import { Select } from "@/ui/Select";
import { CopiesField } from "./CopiesField";
import { CoverField } from "./CoverField";
import { LessonsField } from "./LessonsField";

const kindsOf = (item: MediaItem, typedIn: boolean): MediaKind[] => {
  if (isBook(item)) return [...BOOK_KINDS];
  return typedIn && (item.kind === "anime_tv" || item.kind === "anime_movie") ? ["anime_tv", "anime_movie"] : [];
};
const orNotSet = <T extends string>(value: T | null, options: Option<T>[]): Option<T | "">[] => (value === null ? [{ value: "", label: t().detail.notSet }, ...options] : options);

/** Asks only for what the services cannot know: your copy, and everything about a title you typed in yourself. */
export function YourFields({ item, onChange, anyKind = false, editTitle = false }: { item: MediaItem; onChange: (patch: Partial<MediaItem>) => void; anyKind?: boolean; editTitle?: boolean }) {
  const typedIn = isTypedIn(item);
  // Decided once, so the box does not go away while its number is being typed.
  const [noTotal] = useState(item.totalUnits === null);
  const kinds = typedIn && anyKind ? MEDIA_KINDS : kindsOf(item, typedIn);
  const unit = KINDS[item.kind].unit;
  const course = isCourse(item);
  const [noLength] = useState(item.audioMins === null);
  const audio = isBook(item) && isIn(item, "Audiobook") && (typedIn || noLength);
  const audioH = item.audioMins === null ? null : Math.floor(item.audioMins / 60);
  const audioM = item.audioMins === null ? null : item.audioMins % 60;
  const editedAudio = useRef(false);
  const lookedAudio = useRef<string | null>(null);
  const setAudio = (h: number | null, m: number | null): void => {
    editedAudio.current = true;
    onChange({ audioMins: h === null && m === null ? null : (h ?? 0) * 60 + (m ?? 0) });
  };
  useEffect(() => {
    if (!audio || item.audioMins !== null || editedAudio.current || !item.title.trim()) return;
    const key = `${item.title}|${item.creator}`;
    if (lookedAudio.current === key) return;
    lookedAudio.current = key;
    let alive = true;
    void lookupAudioMins(item.title, item.creator)
      .then((mins) => {
        if (alive && mins && !editedAudio.current) onChange({ audioMins: mins });
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [audio, item.audioMins, item.title, item.creator, onChange]);
  return (
    <>
      {(typedIn || editTitle) && <TextField label={t().detail.title} required value={item.title} onChange={(e) => onChange({ title: e.target.value })} />}
      {(typedIn || course || isBook(item) || isManga(item)) && <CoverField item={item} onChange={(coverUrl) => onChange({ coverUrl })} />}
      <Fields>
        {kinds.length > 0 && <Select label={anyKind && typedIn ? t().add.what : t().detail.shelf} value={item.kind} onChange={(kind) => onChange({ kind })} options={kinds.map((value) => ({ value, label: t().kinds[value] }))} />}
        {/* Steam knows which hours were on a Deck, so that is not a question. */}
        {isGame(item) && (
          <Select<Platform | "">
            label={t().common.platform}
            value={item.platform === "Steam Deck" ? "Steam" : (item.platform ?? "")}
            onChange={(v) => onChange({ platform: v || null })}
            options={orNotSet(item.platform, PLATFORMS.filter((p) => p !== "Steam Deck").map((value) => ({ value, label: platformName(value) })))}
          />
        )}
        {isGame(item) && (
          <Select<Format | "">
            label={t().common.format}
            value={item.format ?? ""}
            onChange={(v) => onChange({ format: v || null })}
            options={orNotSet(item.format, optionsOf<Format>(GAME_FORMATS, t().formats))}
          />
        )}
        {/* A length found by the search is not asked again. A page past it says the edition is longer. */}
        {unit && (!audio || placeUnit(item) !== "minutes") && !course && (typedIn || (isBook(item) && noTotal)) && <NumberField label={t().units[unit.name].total} value={item.totalUnits} onChange={(totalUnits) => onChange({ totalUnits })} />}
        {audio && <NumberField label={t().detail.audioHours} value={audioH} onChange={(h) => setAudio(h, audioM)} />}
        {audio && <NumberField label={t().detail.audioMinutes} value={audioM} onChange={(m) => setAudio(audioH, m)} />}
        {typedIn && item.kind === "manga" && <NumberField label={t().detail.totalVolumes} value={item.totalVolumes} onChange={(totalVolumes) => onChange({ totalVolumes })} />}
        {typedIn && isMovie(item) && <NumberField label={t().detail.runtime} value={item.minsPerUnit} onChange={(minsPerUnit) => onChange({ minsPerUnit })} />}
      </Fields>
      {(isBook(item) || isManga(item)) && <CopiesField item={item} onChange={onChange} />}
      {course && <LessonsField item={item} onChange={onChange} />}
    </>
  );
}
