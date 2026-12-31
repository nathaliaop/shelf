import type { ReactNode } from "react";
import type { Medium } from "@/domain/types";
import { cx } from "./cx";
import css from "./marks.module.css";

/** Reading, watching and playing each have one colour, the one of its tapes. Picked to stay apart for colourblind readers. */
export type Tone = "coral" | "teal" | "blue" | "plum" | "green" | "honey" | "berry" | "leaf";
export const TONE_OF: Record<Medium, Tone> = { read: "teal", watch: "plum", play: "leaf" };
export const crayon = (tone: Tone): string | undefined => css[tone];

/** A progress bar scribbled in crayon. */
export function CrayonBar({ percent, label, tone = "coral" }: { percent: number; label: string; tone?: Tone }) {
  return (
    <span className={css.bar} role="progressbar" aria-label={label} aria-valuenow={Math.round(percent)} aria-valuemin={0} aria-valuemax={100}>
      <span className={cx(css.fill, css[tone])} style={{ width: `${percent}%` }} />
    </span>
  );
}

/** A rubber stamp: dates, hours and other settled facts. */
export const Stamp = ({ children }: { children: ReactNode }) => <span className={css.stamp}>{children}</span>;

export const StickyNote = ({ children, className }: { children: ReactNode; className?: string }) => <div className={cx(css.note, className)}>{children}</div>;

/** A sheet of paper glued to the page. */
export const Paper = ({ children, className, label }: { children: ReactNode; className?: string; label?: string }) => (
  <section className={cx(css.paper, className)} aria-label={label}>
    {children}
  </section>
);

export function CheckBox({ checked, onChange, children, disabled }: { checked: boolean; onChange: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <label className={cx(css.check, checked && css.checked, disabled && !checked && css.locked)}>
      <input type="checkbox" checked={checked} onChange={onChange} disabled={disabled} />
      <span className={css.box} aria-hidden="true">
        {checked && (
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="3.500" strokeLinecap="round">
            <path d="M4 13q4 3 6 7Q13 9 22 3" />
          </svg>
        )}
      </span>
      <span className={css.checkText}>{children}</span>
    </label>
  );
}

export function EmptyPage({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className={css.empty}>
      <h2>{title}</h2>
      <p>{children}</p>
      {action}
    </div>
  );
}
