import type { CSSProperties, ReactNode } from "react";
import { isBook, isManga } from "@/domain/kinds";
import { formatsOf, isPinned } from "@/domain/progress";
import type { Format, MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { Cover } from "./Cover";
import { cx } from "./cx";
import { Icon, type IconName } from "./Icon";
import css from "./Polaroid.module.css";

const TILTS = [-3, 2, -1.5, 3];
export type TapeTone = "teal" | "amber" | "violet" | "pink";
const TAPES: Record<TapeTone, string> = { teal: "#7fb7be", amber: "#f2b84b", violet: "#8d77bd", pink: "#e79bb8" };

export function Tape({ tone = "teal", tilt = -4 }: { tone?: TapeTone; tilt?: number }) {
  return <span className={css.tape} aria-hidden="true" style={{ "--tape": TAPES[tone], rotate: `${tilt}deg` } as CSSProperties} />;
}

/** A small sticker says how you read it. */
const FORMAT_ICON: Record<Format, IconName> = { Physical: "read", Ebook: "ereader", Digital: "ereader", Audiobook: "headphones" };

interface Props {
  item: MediaItem;
  onOpen: () => void;
  /** Alternates the tilt so a page of them looks hand-stuck. */
  index?: number;
  tape?: TapeTone;
  caption?: ReactNode;
  /** Small round corner sticker, such as the run count. */
  badge?: string;
  isNew?: boolean;
  className?: string;
}
export function Polaroid({ item, onOpen, index = 0, tape = "teal", caption, badge, isNew, className }: Props) {
  const formats = isBook(item) || isManga(item) ? formatsOf(item) : [];
  return (
    <button type="button" className={cx(css.polaroid, className)} style={{ rotate: `${TILTS[index % TILTS.length]}deg` }} onClick={onOpen} aria-label={caption ? undefined : [t().common.open(item.title), isNew && t().common.isNew, badge].filter(Boolean).join(", ")}>
      {isPinned(item) ? <span className={css.pin} aria-hidden="true" /> : <Tape tone={tape} tilt={index % 2 ? 4 : -4} />}
      <span className={css.photo}>
        <Cover item={item} />
        {formats.length > 0 && (
          <span className={css.formats}>
            {formats.map((format) => (
              <span key={format}>
                <Icon name={FORMAT_ICON[format]} size={17} />
              </span>
            ))}
          </span>
        )}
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
