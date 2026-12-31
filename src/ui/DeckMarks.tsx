import type { MediaItem } from "@/domain/types";
import css from "./DeckMarks.module.css";

type Deck = NonNullable<MediaItem["deck"]>;
export type Valve = NonNullable<Deck["valve"]>;
export type Players = NonNullable<Deck["players"]>;

/** What the little screen shows: a tick, sliders to move, or a cross. */
const ON_SCREEN: Record<Valve, string> = {
  verified: "M39 23l7 7 13-14",
  playable: "M36 17h26M36 28h26M43 13v8M55 24v8",
  unsupported: "M41 15l15 15M56 15L41 30",
};

/** A Steam Deck with Valve's answer on its screen. */
export const DeckMark = ({ valve }: { valve: Valve }) => (
  <svg className={css.deck} data-valve={valve} viewBox="0 0 98 46" aria-hidden="true">
    <path className={css.body} d="M14 3h70c8 0 12 7 12 17s-2 23-10 23c-6 0-7-5-13-5H25c-6 0-7 5-13 5C4 43 2 30 2 20S6 3 14 3z" />
    <rect className={css.screen} x="26" y="7" width="46" height="31" rx="3" />
    <path className={css.answer} d={ON_SCREEN[valve]} />
    <path className={css.pad} d="M9 15h8M13 11v8" />
    <circle className={css.knob} cx="19" cy="26" r="4" />
    <circle className={css.knob} cx="79" cy="26" r="4" />
    <circle className={css.dot} cx="85" cy="11" r="1.8" />
    <circle className={css.dot} cx="85" cy="19" r="1.8" />
    <circle className={css.dot} cx="81" cy="15" r="1.8" />
    <circle className={css.dot} cx="89" cy="15" r="1.8" />
  </svg>
);

const STAR = "M32 36l3.8 7.7 8.5 1.2-6.2 6 1.5 8.5-7.6-4-7.6 4 1.5-8.5-6.2-6 8.5-1.2z";

const Penguin = () => (
  <>
    <ellipse cx="32" cy="48" rx="10.5" ry="13" fill="#2b3355" />
    <ellipse cx="32" cy="51.5" rx="7" ry="8.5" fill="#fff" />
    <circle cx="28.6" cy="41.5" r="2.3" fill="#fff" />
    <circle cx="35.4" cy="41.5" r="2.3" fill="#fff" />
    <circle cx="29" cy="41.8" r="1.1" fill="#2b3355" />
    <circle cx="35" cy="41.8" r="1.1" fill="#2b3355" />
    <path d="M29 44.5h6l-3 3.5zM25 60.5l5-1.5v2.5h-6zM39 60.5L34 59v2.5h6z" fill="#f2a33a" />
  </>
);

/** The medal players gave it on ProtonDB. Linux's penguin is on the one made for it, and the one that does not start is in pieces. */
export const Medal = ({ tier }: { tier: Players }) => (
  <svg className={css.medal} data-tier={tier} viewBox="0 0 64 74" aria-hidden="true">
    <path className={css.ribbon} d="M14 2h13l9 24-11 5z" />
    <path className={css.ribbonOver} d="M50 2H37l-9 24 11 5z" />
    {tier === "borked" ? (
      <>
        <path className={css.metal} d="M28 27A21 21 0 0 0 25 67l4-9-6-6 8-7-6-7z" />
        <path className={css.metal} d="M36 27a21 21 0 0 1 1 42l3-10-6-6 8-7-6-8z" />
      </>
    ) : (
      <>
        <circle className={css.metal} cx="32" cy="48" r="21" />
        <circle className={css.ring} cx="32" cy="48" r="16.5" />
        {tier === "native" ? <Penguin /> : <path className={css.star} d={STAR} />}
        <path className={css.shine} d="M17 42a16 16 0 0 1 7-8" />
      </>
    )}
  </svg>
);
