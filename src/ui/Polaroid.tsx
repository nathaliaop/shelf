import type { CSSProperties, ReactNode } from "react";
import { categoryOf, mediumOf } from "@/domain/kinds";
import { isPinned } from "@/domain/progress";
import type { Category, MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { Cover } from "./Cover";
import { cx } from "./cx";
import { Icon } from "./Icon";
import css from "./Polaroid.module.css";

const TILTS = [-3, 2, -1.5, 3];
export type TapeTone = "teal" | "green" | "blue" | "violet" | "pink" | "yellow";
const TAPES: Record<TapeTone, string> = { teal: "#7fb7be", green: "#9ed6a0", blue: "#94bdf0", violet: "#8d77bd", pink: "#e79bb8", yellow: "#ffd95c" };
export const tapeColor = (tone: TapeTone): CSSProperties => ({ "--tape": TAPES[tone] }) as CSSProperties;

/** Everywhere in the app, the colour of the tape says what a title is. What is about all of them is yellow, like the year. */
export const TAPE_OF: Record<Category, TapeTone> = { books: "teal", manga: "teal", tv: "violet", anime: "violet", movies: "pink", courses: "blue", games: "green" };

/** With something written on it, the tape is plain and wide enough to read. */
export function Tape({ tone = "teal", tilt = -4, children }: { tone?: TapeTone; tilt?: number; children?: ReactNode }) {
  return (
    <span className={children ? css.written : css.tape} aria-hidden={children ? undefined : "true"} style={{ ...tapeColor(tone), rotate: `${tilt}deg` }}>
      {children}
    </span>
  );
}

const Name = ({ item }: { item: Pick<MediaItem, "kind"> }) => (
  <>
    <Icon name={mediumOf(item)} size={16} /> {t().add.types[categoryOf(item)]}
  </>
);
/** The written tape in a line of text, where there is no photo big enough to hold it. */
export const Kind = ({ item }: { item: Pick<MediaItem, "kind"> }) => (
  <span className={cx(css.written, css.inline)} style={tapeColor(TAPE_OF[categoryOf(item)])}>
    <Name item={item} />
  </span>
);

interface Props {
  item: MediaItem;
  onOpen: () => void;
  /** Alternates the tilt so a page of them looks hand-stuck. */
  index?: number;
  /** Written on the tape, such as what kind of thing it is. */
  label?: ReactNode;
  /** Writes on the tape what the title is, where books, shows and games are side by side. */
  mixed?: boolean | undefined;
  caption?: ReactNode;
  /** Small round corner sticker, such as the run count. */
  badge?: string;
  isNew?: boolean;
  className?: string;
}
export function Polaroid({ item, onOpen, index = 0, mixed, label = mixed && <Name item={item} />, caption, badge, isNew, className }: Props) {
  return (
    <button type="button" className={cx(css.polaroid, className)} style={{ rotate: `${TILTS[index % TILTS.length]}deg` }} onClick={onOpen} aria-label={caption ? undefined : [t().common.open(item.title), isNew && t().common.isNew, badge].filter(Boolean).join(", ")}>
      {isPinned(item) && !label ? (
        <span className={css.pin} aria-hidden="true" />
      ) : (
        <Tape tone={TAPE_OF[categoryOf(item)]} tilt={index % 2 ? 4 : -4}>
          {label}
        </Tape>
      )}
      <span className={css.photo}>
        <Cover item={item} />
        {isNew && <span className={css.new}>{t().common.isNew}</span>}
      </span>
      {caption && <span className={css.caption}>{caption}</span>}
      {badge && <span className={css.badge}>{badge}</span>}
      {item.withWhom.length > 0 && (
        <span className={css.with} aria-label={t().describe.with(item.withWhom.join(", "))} role="img">
          {item.withWhom.map((p) => [...p][0]?.toUpperCase()).slice(0, 2).join("+")}
        </span>
      )}
      {item.favorite && (
        <span className={css.star} aria-label={t().common.favorite} role="img">
          ★
        </span>
      )}
    </button>
  );
}
