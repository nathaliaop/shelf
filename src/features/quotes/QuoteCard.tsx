import type { ReactNode } from "react";
import { markMatches } from "@/domain/text";
import { isIn } from "@/domain/progress";
import { joined } from "@/features/shared/describe";
import { isFromNotes, minutesOf, toggleDone, toggleStar } from "@/domain/highlights";
import type { Highlight, MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { clock } from "@/i18n/format";
import { editItem } from "@/store/shelfStore";
import { CheckBox } from "@/ui/marks";
import { cx } from "@/ui/cx";
import { SearchLink } from "./SearchLink";
import css from "./Quotes.module.css";

const Marked = ({ text, words }: { text: string; words: string[] }) => (words.length ? markMatches(text, words).map((p, i) => (p.hit ? <mark key={i}>{p.text}</mark> : p.text)) : text);

export function placeOf(h: Highlight): string | null {
  const time = minutesOf(h.page);
  return time !== null ? clock(time) : h.page && t().quotes.page(h.page);
}

/** A page of the Kindle is not the same page on paper. With both, each quote says which one it counts by. */
function copyOf(item: MediaItem, h: Highlight): string | null {
  if (!h.page || minutesOf(h.page) !== null || !isIn(item, "Ebook") || !isIn(item, "Physical")) return null;
  return t().formats[h.synced || isFromNotes(h) ? "Ebook" : "Physical"];
}

interface Props {
  item: MediaItem;
  highlight: Highlight;
  /** What was searched for, to be marked in the text. */
  words?: string[];
  /** Its buttons only show once it is tapped, so a page of quotes is just quotes. */
  open: boolean;
  onOpen: () => void;
  children: ReactNode;
}

/** A passage copied onto a slip of paper, with your note stuck under it. */
export function QuoteCard({ item, highlight: h, words = [], open, onOpen, children }: Props) {
  const isLookup = h.kind === "lookup";
  const place = placeOf(h) && joined(placeOf(h), copyOf(item, h));
  const text = (
    <blockquote>
      <Marked text={h.text} words={words} />
    </blockquote>
  );
  return (
    <article className={cx(css.card, h.done && css.done)}>
      <div
        className={css.tap}
        onClick={() => {
          // Choosing words to copy also ends in a click.
          if (!window.getSelection()?.toString()) onOpen();
        }}
      >
        {text}
        {h.note && (
          <p className={css.note}>
            <Marked text={h.note} words={words} />
          </p>
        )}
      </div>
      <footer className={css.foot}>
        {isLookup ? (
          <>
            <CheckBox checked={h.done} onChange={() => editItem(item.id, toggleDone(h.id))}>
              {t().quotes.done}
            </CheckBox>
            <div>{place && <span>{place}</span>}</div>
            <SearchLink highlight={h} />
          </>
        ) : (
          <div>{place && <span>{place}</span>}</div>
        )}
        <button type="button" className={css.more} aria-expanded={open} aria-label={t().quotes.actions} onClick={onOpen} />
        {open && children}
        {!isLookup && (
          <button type="button" className={css.star} aria-label={t().quotes.star} aria-pressed={h.starred} onClick={() => editItem(item.id, toggleStar(h.id))}>
            <span aria-hidden="true">{h.starred ? "★" : "☆"}</span>
          </button>
        )}
      </footer>
    </article>
  );
}
