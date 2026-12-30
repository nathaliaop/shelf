"use client";

import { useState } from "react";
import { categoryOf, isBook, isCourse, isGame, isManga, isMovie, isTypedIn, mediumOf } from "@/domain/kinds";
import { isIsoDate } from "@/domain/dates";
import type { IsoDate, MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { joined } from "@/features/shared/describe";
import { useItems } from "@/features/shared/hooks";
import { YourFields } from "@/features/shared/YourFields";
import { Button } from "@/ui/Button";
import { DateField } from "@/ui/controls";
import css from "./AddSheet.module.css";

/** later: wishlist. now: start it today. seen: done already, go and write when. */
export type AddChoice = "later" | "now" | "seen";

export function ConfirmForm({ initial, onBack, onSave }: { initial: MediaItem; onBack: () => void; onSave: (item: MediaItem, choice: AddChoice, date?: IsoDate | null) => void }) {
  const byRecent = (a: MediaItem, b: MediaItem): number => b.updatedAt.localeCompare(a.updatedAt);
  const lastPlayedOn = [...useItems(isGame)].sort(byRecent).find((g) => g.platform)?.platform;
  const lastMangaOn = [...useItems(isManga)].sort(byRecent).find((m) => m.format)?.format;
  /** The Kindle sends its own, so what is added here is on paper or listened to. */
  const lastReadOn = [...useItems(isBook)].sort(byRecent).find((b) => b.format && b.format !== "Ebook")?.format;
  /** The copy you would most likely have of something like this. */
  const yourCopy = (kind: MediaItem): MediaItem => ({
    ...kind,
    alsoIn: [],
    edition: "",
    platform: isGame(kind) ? (lastPlayedOn && lastPlayedOn !== "Steam Deck" ? lastPlayedOn : "Steam") : null,
    format: isGame(kind) ? "Digital" : isBook(kind) ? (lastReadOn ?? "Physical") : isManga(kind) ? (lastMangaOn ?? "Physical") : null,
  });
  const [item, setItem] = useState<MediaItem>(() => yourCopy(initial));
  const title = item.title.trim();
  /** Null until "Read it already" is pressed. Then the day, empty when it is forgotten. */
  const [ended, setEnded] = useState<string | null>(null);
  const save = (choice: AddChoice): void => {
    if (title) onSave({ ...item, title }, choice);
  };
  const saveEnded = (): void => {
    if (title && ended !== null) onSave({ ...item, title }, "seen", isIsoDate(ended) ? ended : null);
  };
  return (
    <form
      className={css.page}
      onSubmit={(e) => {
        e.preventDefault();
        if (ended === null) save("later");
        else saveEnded();
      }}
    >
      {!isTypedIn(item) && (
        <div>
          <h3>{item.title}</h3>
          <p>{joined(t().add.types[categoryOf(item)], item.subtitle, item.creator, item.year)}</p>
        </div>
      )}
      <YourFields anyKind item={item} onChange={(patch) => setItem(patch.kind ? yourCopy({ ...item, ...patch }) : { ...item, ...patch })} />
      {ended !== null && <DateField label={t().add.endedOn} hint={t().add.endedHint} value={ended} onChange={(e) => setEnded(e.target.value)} />}
      {ended !== null ? (
        <div className={css.row}>
          <Button type="submit">{t().common.save}</Button>
          <Button tone="plain" onClick={() => setEnded(null)}>
            {t().common.back}
          </Button>
        </div>
      ) : (
      <div className={css.row}>
        <Button type="submit" disabled={!title}>
          {t().add.later}
        </Button>
        {isMovie(item) ? (
          <Button tone="sage" icon="check" disabled={!title} onClick={() => save("seen")}>
            {t().add.seen}
          </Button>
        ) : (
          <Button tone="sage" disabled={!title} onClick={() => save("now")}>
            {t().add.now[mediumOf(item)]}
          </Button>
        )}
        {!isMovie(item) && !isCourse(item) && (
          <Button tone="plain" icon="check" disabled={!title} onClick={() => setEnded("")}>
            {t().add.already[mediumOf(item)]}
          </Button>
        )}
        <Button tone="plain" onClick={onBack}>
          {t().common.back}
        </Button>
      </div>
      )}
    </form>
  );
}
