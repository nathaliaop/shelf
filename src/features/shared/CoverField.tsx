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

/** The cover of any edition of a book, a pasted image URL, or your own photo. Without one, the title keeps its drawing. */
export function CoverField({ item, onChange }: { item: MediaItem; onChange: (coverUrl: string | null) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [urlOpen, setUrlOpen] = useState(false);
  const [urlText, setUrlText] = useState("");
  /** null: closed. */
  const [covers, setCovers] = useState<EditionCover[] | "looking" | null>(null);
  const pickPhoto = (): void => input.current?.click();
  const choose = (): void => {
    if (!hasEditionCovers(item)) {
      setUrlOpen((open) => !open);
      return;
    }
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
  const applyUrl = (): void => {
    const clean = urlText.trim();
    if (!/^https:\/\/\S+$/.test(clean)) {
      setError(t().detail.invalidUrl);
      return;
    }
    setError("");
    onChange(clean);
    setUrlText("");
    setUrlOpen(false);
  };
  return (
    <div>
      <div role="group" aria-label={t().detail.cover}>
        <button type="button" className={css.photo} aria-label={item.coverUrl ? t().detail.changeCover : t().detail.chooseCover} aria-expanded={hasEditionCovers(item) ? covers !== null : urlOpen} onClick={choose}>
          <Cover item={item} />
          <span className={css.edit}>
            <Icon name="edit" size={16} />
          </span>
        </button>
        <input ref={input} type="file" accept="image/*" hidden onChange={(e) => void load(e.target.files?.[0]).finally(() => input.current && (input.current.value = ""))} />
      </div>
      {!hasEditionCovers(item) && urlOpen && (
        <div className={css.urlRow}>
          <Button type="button" tone="plain" icon="plus" onClick={pickPhoto}>
            {t().detail.myPhoto}
          </Button>
          <input type="url" className={css.urlInput} placeholder="https://…" value={urlText} onChange={(e) => setUrlText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), applyUrl())} />
          <Button type="button" tone="sage" onClick={applyUrl}>
            {t().detail.useUrl}
          </Button>
        </div>
      )}
      {covers && (
        <>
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
          <div className={css.urlRow}>
            <input type="url" className={css.urlInput} placeholder={t().detail.coverUrlPlaceholder} value={urlText} onChange={(e) => setUrlText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), applyUrl())} />
            <Button type="button" tone="plain" onClick={applyUrl}>
              {t().detail.useUrl}
            </Button>
          </div>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
