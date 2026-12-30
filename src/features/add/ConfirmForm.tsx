"use client";

import { useState } from "react";
import { categoryOf, isBook, isGame, isManga, isMovie, isTypedIn, mediumOf } from "@/domain/kinds";
import type { MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { joined } from "@/features/shared/describe";
import { useItems } from "@/features/shared/hooks";
import { YourFields } from "@/features/shared/YourFields";
import { Button } from "@/ui/Button";
import css from "./AddSheet.module.css";

/** later: wishlist. now: start it today. seen: done already, go and write when. */
export type AddChoice = "later" | "now" | "seen";

export function ConfirmForm({ initial, onBack, onSave }: { initial: MediaItem; onBack: () => void; onSave: (item: MediaItem, choice: AddChoice) => void }) {
  const byRecent = (a: MediaItem, b: MediaItem): number => b.updatedAt.localeCompare(a.updatedAt);
  const lastPlayedOn = [...useItems(isGame)].sort(byRecent).find((g) => g.platform)?.platform;
  const lastMangaOn = [...useItems(isManga)].sort(byRecent).find((m) => m.format)?.format;
  const lastReadOn = [...useItems(isBook)].sort(byRecent).find((b) => b.format)?.format;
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
  const save = (choice: AddChoice): void => {
    if (title) onSave({ ...item, title }, choice);
  };
  return (
    <form
      className={css.page}
      onSubmit={(e) => {
        e.preventDefault();
        save("later");
      }}
    >
      {!isTypedIn(item) && (
        <div>
          <h3>{item.title}</h3>
          <p>{joined(t().add.types[categoryOf(item)], item.subtitle, item.creator, item.year)}</p>
        </div>
      )}
      <YourFields anyKind item={item} onChange={(patch) => setItem(patch.kind ? yourCopy({ ...item, ...patch }) : { ...item, ...patch })} />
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
        <Button tone="plain" onClick={onBack}>
          {t().common.back}
        </Button>
      </div>
    </form>
  );
}
