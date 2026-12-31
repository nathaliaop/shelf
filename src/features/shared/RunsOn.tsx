"use client";

import { useState, type ReactNode } from "react";
import { deckVerdict } from "@/domain/progress";
import type { MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { DeckMark, Medal } from "@/ui/DeckMarks";
import { Icon, type IconName } from "@/ui/Icon";
import { Sheet } from "@/ui/Sheet";
import css from "./RunsOn.module.css";

/** What each note is about, at a glance. */
const PICTURES: Record<NonNullable<MediaItem["deck"]>["notes"][number], IconName> = {
  smallText: "text",
  controls: "play",
  gamepadOff: "play",
  keyboard: "keyboard",
  launcher: "window",
  resolution: "watch",
  slow: "gauge",
  glyphs: "play",
  exit: "exit",
  warning: "info",
  online: "wifi",
  firstOnline: "wifi",
  antiCheat: "shield",
  tooHeavy: "gauge",
  system: "close",
};

const Says = ({ who, mark, words: [name, means] }: { who: string; mark: ReactNode; words: string[] }) => (
  <div>
    <dt>{who}</dt>
    <dd>
      {mark}
      <strong>{name}</strong>
      {means}
    </dd>
  </div>
);

/** Where a Steam game runs besides a PC. The Deck's pill opens to what to change, and who says so. */
export function RunsOn({ item }: { item: MediaItem }) {
  const [open, setOpen] = useState(false);
  const verdict = deckVerdict(item);
  if (!item.deck || (!verdict && !item.deck.mac)) return null;
  const { valve, players, notes, mac, app } = item.deck;
  return (
    <div>
      <div className={css.pills}>
        {verdict && (
          <button type="button" className={css.pill} aria-haspopup="dialog" onClick={() => setOpen(true)}>
            {t().play.deck[verdict]}
            <Icon name="info" size={18} />
          </button>
        )}
        {mac && <span className={css.pill}>{t().play.onMac}</span>}
      </div>
      {open && (
        <Sheet title={t().play.deck[verdict!]} onClose={() => setOpen(false)}>
          <ul className={css.notes}>
            {notes.length ? (
              notes.map((note) => (
                <li key={note}>
                  <Icon name={PICTURES[note]} size={30} />
                  <div>
                    <strong>{t().play.deckNotes[note].what}</strong>
                    <p>{t().play.deckNotes[note].how}</p>
                  </div>
                </li>
              ))
            ) : (
              <li data-verdict={verdict}>
                <Icon name={verdict === "no" ? "close" : "check"} size={30} />
                <div>{t().play.deckWhy[verdict!]}</div>
              </li>
            )}
          </ul>
          {(valve || players) && (
            <dl className={css.says}>
              {valve && <Says who="Valve" mark={<DeckMark valve={valve} />} words={t().detail.valve[valve]!} />}
              {players && <Says who={t().detail.playersSay} mark={<Medal tier={players} />} words={t().detail.players[players]!} />}
            </dl>
          )}
          {app && (
            <a className={css.tips} href={`https://www.protondb.com/app/${app}`} target="_blank" rel="noreferrer">
              {t().play.deckTips}
            </a>
          )}
        </Sheet>
      )}
    </div>
  );
}
