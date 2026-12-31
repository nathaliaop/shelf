"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { togglePin } from "@/domain/mutations";
import { isPinned } from "@/domain/progress";
import { saysMore } from "@/domain/text";
import type { MediaItem } from "@/domain/types";
import { editItem } from "@/store/shelfStore";
import { hasArrived, openItem, setFind, useUi } from "@/store/uiStore";
import { t } from "@/i18n";
import { cx } from "@/ui/cx";
import { Icon } from "@/ui/Icon";
import { Polaroid } from "@/ui/Polaroid";
import css from "./TitleRow.module.css";

interface Props {
  item: MediaItem;
  index: number;
  /** One line under the title. */
  meta: ReactNode;
  children?: ReactNode;
  isNew?: boolean;
  /** Offers the pin that keeps it on top. */
  canPin?: boolean | undefined;
}

function pin(item: MediaItem): void {
  editItem(item.id, togglePin);
  // It has just gone up there.
  if (!isPinned(item) && item.status === "active") window.scrollTo?.({ top: 0, behavior: "smooth" });
}

/** One title on the page: a taped photo with its notes beside it, swapping sides as you go down. */
export function TitleRow({ item, index, meta, children, isNew, canPin }: Props) {
  const runs = item.runs.length;
  const row = useRef<HTMLElement>(null);
  const arrived = useUi((s) => s.arrived === item.id);
  useEffect(() => {
    if (!arrived) return;
    row.current?.scrollIntoView({ block: "center" });
    hasArrived();
  }, [arrived]);
  return (
    <article ref={row} className={cx(css.row, index % 2 === 1 && css.flip)}>
      <Polaroid item={item} index={index} onOpen={() => openItem(item.id)} isNew={isNew} badge={runs > 1 ? `×${runs}` : undefined} />
      <div className={css.notes}>
        <div className={css.heading}>
          <h2>
            <button type="button" className={css.title} onClick={() => openItem(item.id)}>
              {item.title}
            </button>
          </h2>
          {canPin && (
            <button type="button" className={css.pin} aria-label={t().common.pin(item.title)} aria-pressed={isPinned(item)} onClick={() => pin(item)}>
              <Icon name="pin" />
            </button>
          )}
        </div>
        {saysMore(item.subtitle, item.title) && <p className={css.subtitle}>{item.subtitle}</p>}
        <p className={css.meta}>{meta}</p>
        {children}
      </div>
    </article>
  );
}

export const Rows = ({ children }: { children: ReactNode }) => <div className={css.rows}>{children}</div>;
export const Actions = ({ children }: { children: ReactNode }) => <div className={css.actions}>{children}</div>;

/** The line above a list: filters on one side, things to do on the other. */
export const Toolbar = ({ filters, children }: { filters?: ReactNode; children?: ReactNode }) => (
  <div className={cx(css.toolbar, !filters && css.lone)}>
    <div className={css.toolbarFilters}>{filters}</div>
    {children && <div className={css.toolbarActions}>{children}</div>}
  </div>
);
/** Turns the line above the list into a field that looks through the whole section. */
export const FindButton = () => (
  <button type="button" className={css.find} aria-label={t().common.find} onClick={() => setFind("")}>
    <Icon name="search" size={24} />
  </button>
);
export const SectionTitle = ({ children, aside }: { children: ReactNode; aside?: ReactNode }) => (
  <div className={css.section}>
    <h2>{children}</h2>
    {aside && <span>{aside}</span>}
  </div>
);
