"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { cx } from "./cx";
import { Field, optionText, type PickProps } from "./controls";
import { Icon } from "./Icon";
import css from "./Select.module.css";

const GAP = 6;
const EDGE = 10;

/** The app's own dropdown: how many each choice has shows in the open list, never on the button. A slip of paper that opens over everything. `narrow` is a second filter beside a first: only an icon until it leaves something out. `quiet` is a line of text with a calendar. Keys work as in any other: arrows, Home, End, letters, Enter and Esc. */
export function Select<T extends string>({ label, options, value, onChange, bare, narrow, quiet }: PickProps<T> & { bare?: boolean; narrow?: boolean; quiet?: boolean }) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  /** Where to start when a letter opened the list, instead of on the current choice. */
  const startAt = useRef<number | null>(null);
  /** Where the button was when the list was put beside it. */
  const placedAt = useRef(0);
  const typed = useRef({ text: "", at: 0 });
  const chosen = Math.max(0, options.findIndex((o) => o.value === value));
  const current = options[chosen];
  const hide = (): void => list.current?.hidePopover();

  /** Under the button, or above it when there is more room there. */
  const place = (): void => {
    const from = button.current?.getBoundingClientRect();
    const menu = list.current;
    if (!from || !menu) return;
    placedAt.current = from.top;
    const below = innerHeight - from.bottom - GAP - EDGE;
    const above = from.top - GAP - EDGE;
    const up = menu.scrollHeight > below && above > below;
    menu.style.maxHeight = `${Math.max(120, up ? above : below)}px`;
    menu.style.minWidth = `${from.width}px`;
    menu.style.top = up ? "auto" : `${from.bottom + GAP}px`;
    menu.style.bottom = up ? `${innerHeight - from.top + GAP}px` : "auto";
    menu.style.left = `${Math.max(EDGE, Math.min(from.left, innerWidth - menu.offsetWidth - EDGE))}px`;
  };
  useEffect(() => {
    if (!open) return;
    // The button moves away from its list when the page scrolls or turns. News of a scroll can come late, from before the list opened: then the button has not moved.
    const onScroll = (): void => {
      const top = button.current?.getBoundingClientRect().top ?? 0;
      if (Math.abs(top - placedAt.current) > 1) hide();
    };
    addEventListener("scroll", onScroll, true);
    addEventListener("resize", hide);
    return () => {
      removeEventListener("scroll", onScroll, true);
      removeEventListener("resize", hide);
    };
  }, [open]);
  useEffect(() => {
    if (open) list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const pick = (index: number): void => {
    const option = options[index];
    hide();
    if (option && option.value !== value) onChange(option.value);
  };
  const onKeyDown = (e: KeyboardEvent): void => {
    // Asked of the page itself: a fast second key can come before React hears that the list opened.
    const isOpen = list.current?.matches(":popover-open") ?? false;
    const last = options.length - 1;
    const steps: Record<string, number> = { ArrowDown: Math.min(last, active + 1), ArrowUp: Math.max(0, active - 1), Home: 0, End: last };
    const step = steps[e.key];
    if (step !== undefined) {
      e.preventDefault();
      if (isOpen) setActive(step);
      else list.current?.showPopover();
    } else if (isOpen && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      pick(active);
    } else if (isOpen && e.key === "Tab") hide();
    else if (e.key.length === 1 && e.key !== " " && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const text = (e.timeStamp - typed.current.at < 700 ? typed.current.text : "") + e.key.toLowerCase();
      typed.current = { text, at: e.timeStamp };
      const found = options.findIndex((o) => o.label.toLowerCase().startsWith(text));
      if (found < 0) return;
      if (!isOpen) {
        startAt.current = found;
        list.current?.showPopover();
      }
      setActive(found);
    }
  };
  const control = (
    <>
      <button
        ref={button}
        id={id}
        type="button"
        role="combobox"
        className={cx(css.button, !bare && !narrow && !quiet && css.wide, narrow && css.narrow, quiet && css.quiet)}
        data-on={(narrow && chosen > 0) || undefined}
        aria-label={bare || narrow || quiet ? label : undefined}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        popoverTarget={`${id}-list`}
        onKeyDown={onKeyDown}
      >
        {narrow && <Icon name="filter" size={24} />}
        {quiet && <Icon name="year" size={20} />}
        <span className={cx(narrow && chosen === 0 && "visually-hidden")}>{current?.label}</span>
        {!narrow && !quiet && <Icon name="down" size={18} />}
      </button>
      <ul
        ref={list}
        id={`${id}-list`}
        role="listbox"
        aria-label={label}
        popover="auto"
        className={css.list}
        // "toggle" comes a moment after opening, too late: a quick second key has already moved on.
        onBeforeToggle={(e) => {
          if (e.newState !== "open") return;
          setActive(startAt.current ?? chosen);
          startAt.current = null;
        }}
        onToggle={(e) => {
          const opened = e.newState === "open";
          if (opened) {
            place();
          }
          setOpen(opened);
        }}
      >
        {options.map((o, i) => (
          <li key={o.value} id={`${id}-${i}`} role="option" aria-selected={i === chosen} data-active={i === active || undefined} onPointerMove={() => setActive(i)} onClick={() => pick(i)}>
            <span>{optionText(o)}</span>
            {i === chosen && <Icon name="check" size={18} />}
          </li>
        ))}
      </ul>
    </>
  );
  return bare || narrow || quiet ? (
    control
  ) : (
    <Field id={id} label={label}>
      {control}
    </Field>
  );
}
