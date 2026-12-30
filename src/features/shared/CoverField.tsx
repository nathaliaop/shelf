"use client";

import { useRef, useState } from "react";
import type { MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { errorText } from "@/i18n/errors";
import { editionCovers, hasEditionCovers, smallCover, type EditionCover } from "@/services/editionCovers";
import { readPhoto } from "@/services/photo";
import { Button } from "@/ui/Button";
import { Icon } from "@/ui/Icon";
import { Cover } from "@/ui/Cover";
import css from "./CoverField.module.css";

/** The cover of any edition of a book, or your own photo. Without one, the title keeps its drawing. */
export function CoverField({ item, onChange }: { item: MediaItem; onChange: (coverUrl: string | null) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  /** null: closed. */
  const [covers, setCovers] = useState<EditionCover[] | "looking" | null>(null);
  const pickPhoto = (): void => input.current?.click();
  const choose = (): void => {
    if (!hasEditionCovers(item)) return pickPhoto();
    if (covers) return setCovers(null);
    setError("");
    setCovers("looking");
    void editionCovers(item).then(setCovers, (e: unknown) => {
      // Your own photo is still there to choose.
      setCovers([]);
      setError(errorText(e));
    });
  };
  const load = async (file: File | undefined): Promise<void> => {
    if (!file) return;
    setError("");
    await readPhoto(file).then(onChange, (e: unknown) => setError(errorText(e)));
  };
  return (
    <div>
      <div className={css.cover} role="group" aria-label={t().detail.cover}>
        <span className={css.photo}>
          <Cover item={item} />
        </span>
        <div className={css.buttons}>
          <Button tone="plain" aria-expanded={hasEditionCovers(item) ? covers !== null : undefined} onClick={choose}>
            {item.coverUrl ? t().detail.changeCover : t().detail.chooseCover}
          </Button>
          {item.coverUrl && (
            <Button tone="plain" onClick={() => onChange(null)}>
              {t().detail.noCover}
            </Button>
          )}
        </div>
        <input ref={input} type="file" accept="image/*" hidden onChange={(e) => void load(e.target.files?.[0]).finally(() => input.current && (input.current.value = ""))} />
      </div>
      {covers && (
        <ul className={css.editions} aria-label={t().detail.editionCovers}>
          <li>
            <button type="button" className={css.mine} onClick={pickPhoto}>
              <Icon name="plus" size={22} />
              {t().detail.myPhoto}
            </button>
          </li>
          {covers === "looking" ? (
            <li role="status">…</li>
          ) : (
            covers.map(({ url, edition, year }) => (
              <li key={url}>
                <button type="button" aria-pressed={item.coverUrl === url} aria-label={[edition, year].filter(Boolean).join(", ") || t().detail.cover} onClick={() => onChange(url)}>
                  <img src={smallCover(url)} alt="" loading="lazy" referrerPolicy="no-referrer" />
                  <span>{year}</span>
                  {edition && <small>{edition}</small>}
                </button>
              </li>
            ))
          )}
        </ul>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
