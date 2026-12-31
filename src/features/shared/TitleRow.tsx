"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { saysMore } from "@/domain/text";
import type { MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { hasArrived, openItem, setFind, useUi } from "@/store/uiStore";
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
}

/** One title on the page: a taped photo with its notes beside it, swapping sides as you go down. */
export function TitleRow({ item, index, meta, children, isNew }: Props) {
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
export function Toolbar({ filters, children }: { filters?: ReactNode; children?: ReactNode }) {
  const finding = useUi((s) => s.find !== null);
  const typed = useUi((s) => Boolean(s.find?.trim()));
  return (
    <div data-toolbar className={cx(css.toolbar, !filters && css.lone, finding && css.finding)}>
      {!typed && <div className={css.toolbarFilters}>{filters}</div>}
      {children && <div className={css.toolbarActions}>{children}</div>}
    </div>
  );
}
/** Turns its button into a field that looks through the whole section, right beside the filter. */
export function FindButton() {
  const typed = useUi((s) => s.find);
  if (typed !== null) {
    return (
      <div data-find className={css.field}>
        <Icon name="search" size={24} />
        <input
          type="search"
          autoFocus
          enterKeyHint="search"
          aria-label={t().common.find}
          placeholder={t().common.find}
          value={typed}
          onChange={(e) => setFind(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && setFind(null)}
        />
        <button type="button" aria-label={t().common.close} onClick={() => setFind(null)}>
          <Icon name="close" />
        </button>
      </div>
    );
  }
  return (
    <button type="button" className={css.find} aria-label={t().common.find} onClick={() => setFind("")}>
      <Icon name="search" size={24} />
    </button>
  );
}
export const SectionTitle = ({ children, aside }: { children: ReactNode; aside?: ReactNode }) => (
  <div className={css.section}>
    <h2>{children}</h2>
    {aside && <span>{aside}</span>}
  </div>
);
