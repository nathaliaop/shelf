"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { t } from "@/i18n";
import { IconButton } from "./Button";
import { cx } from "./cx";
import css from "./Sheet.module.css";

/** A loose page laid over the diary: slides up on a phone, sits in the middle on a desk. A `spread` opens there like a book: the header on the left page, the rest on the right. */
export function Sheet({ title, onClose, children, header, spread }: { title: string; onClose: () => void; children: ReactNode; header?: ReactNode; spread?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const opener = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={cx(css.sheet, spread && css.spread)}
      aria-label={title}
      onCancel={(e) => {
        // A sheet over this one also tells it about its Escape.
        if (e.target !== ref.current) return;
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className={css.page}>
        <header className={css.header}>
          {header ?? <h2>{title}</h2>}
          <IconButton icon="close" label={t().common.close} onClick={onClose} className={css.close} />
        </header>
        <div className={css.body}>{children}</div>
      </div>
    </dialog>
  );
}
