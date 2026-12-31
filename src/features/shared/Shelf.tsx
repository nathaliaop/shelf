import type { ReactNode } from "react";
import type { MediaItem, Status } from "@/domain/types";
import { lastFinished } from "@/domain/progress";
import { byWarmth } from "@/domain/stats";
import { shortDate } from "@/i18n/format";
import { authorOf } from "./describe";
import { openItem } from "@/store/uiStore";
import { Icon } from "@/ui/Icon";
import { Polaroid } from "@/ui/Polaroid";
import css from "./Shelf.module.css";

/** As many photos as fit in one line of a wide page. */
const FITS = 7;
/** What a heading takes, in photos. */
const SHORTEST = 2;
/** How many photos still fit on the line of a shelf that has `taken`; a whole line when too few would. */
export function roomBeside(taken: number): number {
  const left = taken ? FITS - Math.max(SHORTEST, taken) : FITS;
  return left < SHORTEST ? FITS : left;
}

export const Shelves = ({ children }: { children: ReactNode }) => <div className={css.shelves}>{children}</div>;

/** A heading that opens the page it is a glimpse of. Without `onOpen` everything is here already. */
export const ShelfTitle = ({ children, onOpen, aside }: { children: ReactNode; onOpen?: () => void; aside?: ReactNode }) => (
  <div className={css.head}>
    <h2>
      {onOpen ? (
        <button type="button" onClick={onOpen}>
          {children}
          <Icon name="right" size={24} />
        </button>
      ) : (
        children
      )}
    </h2>
    {aside}
  </div>
);

const ORDER: Record<Status, number> = { queued: 0, finished: 1, dropped: 2, active: 3 };
/** What is to come, then what was finished last. What is `above`, on top of the page, is not shown twice. */
export function glimpse(items: MediaItem[], above: MediaItem[] = []): MediaItem[] {
  return items.filter((i) => !above.includes(i)).sort((a, b) => ORDER[a.status] - ORDER[b.status] || (lastFinished(b) ?? "").localeCompare(lastFinished(a) ?? "") || byWarmth(a, b));
}
const noteOf = (item: MediaItem): string => {
  const date = item.status === "finished" ? lastFinished(item) : null;
  return date ? shortDate(date) : authorOf(item) || String(item.year ?? "");
};

/** One line of loose photos under its heading. Nothing at all when there is nothing to show. */
export function Shelf({ title, items, onOpen, mixed, note = noteOf, onPick = (item) => openItem(item.id) }: { title: string; items: MediaItem[]; onOpen: () => void; mixed?: boolean; note?: (item: MediaItem) => string; onPick?: (item: MediaItem) => void }) {
  if (!items.length) return null;
  const shown = items.slice(0, FITS);
  return (
    <section className={css.shelf}>
      <ShelfTitle onOpen={onOpen}>{title}</ShelfTitle>
      <ul className={css.photos}>
        {shown.map((item, i) => (
          <li key={item.id}>
            <Polaroid
              item={item}
              mixed={mixed}
              index={i}
              onOpen={() => onPick(item)}
              caption={
                <>
                  <strong>{item.title}</strong>
                  {note(item)}
                </>
              }
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
