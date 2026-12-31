"use client";

import { useState } from "react";
import { checkDlcs, dropDlc, keepDlc, otherDlcs, toggleDlc, type KnownDlc } from "@/domain/dlc";
import type { MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { editItem } from "@/store/shelfStore";
import { cx } from "@/ui/cx";
import { Icon } from "@/ui/Icon";
import css from "./Dlcs.module.css";

const Photo = ({ dlc }: { dlc: KnownDlc }) => (
  <>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {dlc.coverUrl && <img src={dlc.coverUrl} alt="" loading="lazy" />}
    <span>{dlc.title}</span>
  </>
);

/** The ones you have, each ticked once played. The rest of what the store sells stays folded, out of the way. */
export function Dlcs({ item, known, asking }: { item: MediaItem; known: KnownDlc[]; asking: boolean }) {
  const mine = item.dlcs;
  /** Open while you pick the first ones, and it does not close on you after each. */
  const [unfolded, setUnfolded] = useState(!mine.length);
  const others = otherDlcs(known, mine);
  const played = mine.filter((d) => d.played).length;
  const lead = !mine.length && !others.length ? (asking ? t().detail.dlcAsking : t().detail.dlcNone) : !mine.length ? t().detail.dlcPick : played ? t().detail.dlcPlayed(played, mine.length) : t().detail.dlcTick;
  const rest = (
    <ul className={css.grid}>
      {others.map((dlc) => (
        <li key={dlc.id}>
          <button type="button" className={cx(css.card, css.other)} onClick={() => editItem(item.id, keepDlc(dlc))}>
            <Photo dlc={dlc} />
          </button>
        </li>
      ))}
    </ul>
  );
  return (
    <>
      <p className={css.lead}>{lead}</p>
      {mine.length > 0 && <ul className={css.grid}>
        {mine.map((dlc) => (
          <li key={dlc.id}>
            <button type="button" className={css.card} aria-pressed={dlc.played} onClick={() => editItem(item.id, (i) => checkDlcs(toggleDlc(dlc.id)(i)))}>
              <Photo dlc={dlc} />
              <span className={css.tick} aria-hidden="true">
                {dlc.played && <Icon name="check" size={20} />}
              </span>
            </button>
            <button type="button" className={css.drop} aria-label={t().detail.dlcDrop(dlc.title)} onClick={() => editItem(item.id, dropDlc(dlc.id))}>
              ×
            </button>
          </li>
        ))}
      </ul>}
      {others.length > 0 && (
        <details className={css.rest} open={unfolded} onToggle={(e) => setUnfolded(e.currentTarget.open)}>
          <summary>{t().detail.dlcOthers(others.length)}</summary>
          {rest}
        </details>
      )}
    </>
  );
}
