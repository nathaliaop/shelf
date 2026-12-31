"use client";

import { useRef, useState } from "react";
import { toggleDone, toLookUp, type ToLookUp } from "@/domain/highlights";
import type { Highlight, MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { useItems } from "@/features/shared/hooks";
import { editItem } from "@/store/shelfStore";
import { openItem } from "@/store/uiStore";
import { CheckBox } from "@/ui/marks";
import { placeOf } from "./QuoteCard";
import { SearchLink } from "./SearchLink";
import css from "./Quotes.module.css";

const hasLookups = (i: MediaItem): boolean => i.highlights.some((h) => h.kind === "lookup");

function Books({ books, of }: { books: ToLookUp[]; of: (b: ToLookUp) => Highlight[] }) {
  return books.map((b) => {
    const list = of(b);
    return (
      list.length > 0 && (
        <section key={b.item.id} className={css.lookups} aria-label={b.item.title}>
          <h3>
            <button type="button" onClick={() => openItem(b.item.id)}>
              {b.item.title}
            </button>
          </h3>
          <ul>
            {list.map((h) => (
              <li key={h.id} className={h.done ? css.done : undefined}>
                <CheckBox checked={h.done} onChange={() => editItem(b.item.id, toggleDone(h.id))}>
                  <span className={css.what}>{h.text}</span>
                  {(placeOf(h) || h.note) && <small>{[placeOf(h), h.note].filter(Boolean).join(" · ")}</small>}
                </CheckBox>
                <SearchLink highlight={h} />
              </li>
            ))}
          </ul>
        </section>
      )
    );
  });
}

/** A sticky note on Read, there only while something waits. It opens into one list of what was marked in every book. */
export function LookUpNote() {
  const books = toLookUp(useItems(hasLookups));
  const button = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const count = (of: (b: ToLookUp) => Highlight[]): number => books.reduce((n, b) => n + of(b).length, 0);
  const waiting = count((b) => b.waiting);
  const done = count((b) => b.done);
  // Ticking the last one does not take the list away from under your finger.
  if (!waiting && !open) return null;
  return (
    <>
      <button ref={button} type="button" className={css.reminder} popoverTarget="lookups" aria-expanded={open}>
        {t().quotes.toLookUp} · {waiting}
      </button>
      <div
        ref={popup}
        id="lookups"
        popover="auto"
        role="dialog"
        aria-label={t().quotes.toLookUp}
        className={css.popup}
        onBeforeToggle={(e) => {
          const from = button.current?.getBoundingClientRect();
          if (e.newState !== "open" || !from || !popup.current) return;
          const width = Math.min(360, innerWidth - 32);
          popup.current.style.top = `${from.bottom + 6}px`;
          popup.current.style.left = `${Math.max(16, Math.min(from.left, innerWidth - width - 16))}px`;
        }}
        onToggle={(e) => setOpen(e.newState === "open")}
      >
        {waiting === 0 && <p role="status">{t().quotes.nothingLeft}</p>}
        <Books books={books} of={(b) => b.waiting} />
        {done > 0 && (
          <details className={css.over}>
            <summary>{t().quotes.lookedUp(done)}</summary>
            <Books books={books} of={(b) => b.done} />
          </details>
        )}
      </div>
    </>
  );
}
