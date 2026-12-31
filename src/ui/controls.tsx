"use client";

import { useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import css from "./controls.module.css";
import { cx } from "./cx";

export interface Option<T extends string> {
  value: T;
  label: string;
  count?: number;
  /** Class of a colour swatch, when the filters are also the key of a chart. */
  swatch?: string | undefined;
}
export interface PickProps<T extends string> {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}

export const optionText = (o: Option<string>): string => (o.count === undefined ? o.label : `${o.label} (${o.count})`);

/** Index tabs along the top of a page. */
export function Tabs<T extends string>({ options, value, onChange, label }: PickProps<T>) {
  return (
    <div className={css.tabs} data-tabs="" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {optionText(o)}
        </button>
      ))}
    </div>
  );
}

/** Quiet row of filters that scrolls sideways when it has to. */
export function Filters<T extends string>({ options, value, onChange, label, wrap }: PickProps<T> & { wrap?: boolean }) {
  return (
    <div className={cx(css.filters, wrap && css.wrap)} role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.swatch && <span className={cx(css.swatch, o.swatch)} aria-hidden="true" />}
          {optionText(o)}
        </button>
      ))}
    </div>
  );
}

export const Field = ({ id, label, hint, children }: { id: string; label: string; hint?: string | undefined; children: ReactNode }) => (
  <div className={css.field}>
    <label htmlFor={id}>{label}</label>
    {children}
    {hint && <small>{hint}</small>}
  </div>
);

export function TextField({ label, hint, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  const id = useId();
  return (
    <Field id={id} label={label} hint={hint}>
      <input id={id} type="text" autoComplete="off" {...rest} />
    </Field>
  );
}

/** The device's own date picker, opened from anywhere in the box and not only from its small icon. */
export const DateField = (props: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { label: string; hint?: string }) => (
  <TextField
    {...props}
    type="date"
    onClick={(e) => {
      try {
        e.currentTarget.showPicker?.();
      } catch {
        // Inside another site's frame a browser can refuse. The icon still works.
      }
    }}
  />
);

/** A box with its name inside, for rows where a label on top would be too much. */
export const BareInput = ({ label, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: string }) => (
  <span className={css.box}>
    <input autoComplete="off" aria-label={label} placeholder={label} {...rest} />
  </span>
);

/** Whole numbers only; empty means "not known". */
export function NumberField({ label, value, onChange, hint, min = 0 }: { label: string; value: number | null; onChange: (value: number | null) => void; hint?: string; min?: number }) {
  const id = useId();
  return (
    <Field id={id} label={label} hint={hint}>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        step={1}
        value={value ?? ""}
        onChange={(e) => {
          const n = Math.trunc(e.target.valueAsNumber);
          onChange(Number.isFinite(n) ? Math.max(min, Math.min(n, 1_000_000)) : null);
        }}
      />
    </Field>
  );
}

export function TextArea({ label, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  const id = useId();
  return (
    <Field id={id} label={label}>
      <textarea id={id} rows={3} {...rest} />
    </Field>
  );
}

export const Fields = ({ children }: { children: ReactNode }) => <div className={css.fields}>{children}</div>;

export const optionsOf = <T extends string>(values: readonly T[], words?: Record<T, string>): Option<T>[] => values.map((value) => ({ value, label: words?.[value] ?? value }));
