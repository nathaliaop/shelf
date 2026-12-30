"use client";

import { useState } from "react";
import { deckVerdict } from "@/domain/progress";
import type { MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { Icon } from "@/ui/Icon";
import { Sheet } from "@/ui/Sheet";
import css from "./RunsOn.module.css";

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
          <ul className={css.notes} data-verdict={verdict}>
            {(notes.length ? notes.map((note) => t().play.deckNotes[note]) : [t().play.deckWhy[verdict!]]).map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
          {(valve || players) && (
            <dl className={css.says}>
              {valve && (
                <div>
                  <dt>Valve</dt>
                  <dd>{t().detail.valve[valve]}</dd>
                </div>
              )}
              {players && (
                <div>
                  <dt>{t().detail.playersSay}</dt>
                  <dd>{t().detail.players[players]}</dd>
                </div>
              )}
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
