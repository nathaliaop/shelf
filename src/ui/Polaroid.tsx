import type { CSSProperties, ReactNode } from "react";
import { isPinned } from "@/domain/progress";
import type { MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { Cover } from "./Cover";
import { cx } from "./cx";
import css from "./Polaroid.module.css";

const TILTS = [-3, 2, -1.5, 3];
export type TapeTone = "teal" | "amber" | "violet" | "pink";
const TAPES: Record<TapeTone, string> = { teal: "#7fb7be", amber: "#f2b84b", violet: "#8d77bd", pink: "#e79bb8" };

/** With something written on it, the tape is plain and wide enough to read. */
export function Tape({ tone = "teal", tilt = -4, children }: { tone?: TapeTone; tilt?: number; children?: ReactNode }) {
  return (
    <span className={children ? css.written : css.tape} aria-hidden={children ? undefined : "true"} style={{ "--tape": TAPES[tone], rotate: `${tilt}deg` } as CSSProperties}>
      {children}
    </span>
  );
}

interface Props {
  item: MediaItem;
  onOpen: () => void;
  /** Alternates the tilt so a page of them looks hand-stuck. */
  index?: number;
  tape?: TapeTone;
  /** Written on the tape, such as what kind of thing it is. */
  label?: ReactNode;
  caption?: ReactNode;
  /** Small round corner sticker, such as the run count. */
  badge?: string;
  isNew?: boolean;
  className?: string;
}
export function Polaroid({ item, onOpen, index = 0, tape = "teal", label, caption, badge, isNew, className }: Props) {
  return (
    <button type="button" className={cx(css.polaroid, className)} style={{ rotate: `${TILTS[index % TILTS.length]}deg` }} onClick={onOpen} aria-label={caption ? undefined : [t().common.open(item.title), isNew && t().common.isNew, badge].filter(Boolean).join(", ")}>
      {isPinned(item) && !label ? (
        <span className={css.pin} aria-hidden="true" />
      ) : (
        <Tape tone={tape} tilt={index % 2 ? 4 : -4}>
          {label}
        </Tape>
      )}
      <span className={css.photo}>
        <Cover item={item} />
        {isNew && <span className={css.new}>{t().common.isNew}</span>}
      </span>
      {caption && <span className={css.caption}>{caption}</span>}
      {badge && <span className={css.badge}>{badge}</span>}
      {item.favorite && (
        <span className={css.star} aria-label={t().common.favorite} role="img">
          ★
        </span>
      )}
    </button>
  );
}
