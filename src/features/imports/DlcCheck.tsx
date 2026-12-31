"use client";

import { useEffect, useState } from "react";
import { checkDlcs, dlcsToCheck, keepDlc, toggleDlc } from "@/domain/dlc";
import { isGame } from "@/domain/kinds";
import type { MediaItem } from "@/domain/types";
import { useLibrary } from "@/features/shared/hooks";
import { t } from "@/i18n";
import { askDlcs } from "@/services/about";
import { STANDALONE } from "@/services/capabilities";
import { markLooked, notLooked, takeOwned } from "@/services/imports/steamOwned";
import { editItem, useShelf } from "@/store/shelfStore";
import { openItem } from "@/store/uiStore";
import { Icon } from "@/ui/Icon";
import css from "./DlcCheck.module.css";

type Looking = { done: number; total: number } | null;
/** The store asks for a rest after this many no's in a row. What is left waits for the next time. */
const ENOUGH = 3;

/** Goes through the games you started, one at a time, and marks the DLCs you have in each. */
async function lookThrough(onStep: (step: Looking) => void, isGone: () => boolean): Promise<void> {
  const games = notLooked(useShelf.getState().library.items.filter((i) => isGame(i) && i.status !== "queued"));
  let failed = 0;
  for (const [done, game] of games.entries()) {
    onStep({ done, total: games.length });
    const known = await askDlcs(game).catch(() => null);
    if (isGone()) return;
    if (known) {
      failed = 0;
      for (const dlc of takeOwned(known)) editItem(game.id, keepDlc(dlc));
      markLooked(game.id);
    } else if (++failed === ENOUGH) break;
  }
  onStep(null);
}

export function useDlcsToCheck(): { games: MediaItem[]; looking: Looking } {
  const [looking, setLooking] = useState<Looking>(null);
  useEffect(() => {
    if (STANDALONE) return;
    let gone = false;
    void lookThrough(setLooking, () => gone);
    return () => void (gone = true);
  }, []);
  return { games: dlcsToCheck(useLibrary().items), looking };
}

/** Tap the ones you played and the game leaves the list, so it does come to an end. */
export function DlcCheck({ games, looking }: { games: MediaItem[]; looking: Looking }) {
  return (
    <>
      {looking && <p role="status">{t().gaps.dlcsLooking(looking.done, looking.total)}</p>}
      {games.length > 0 && (
        <details className={css.check}>
          <summary>
            {t().gaps.dlcs} · {games.length}
          </summary>
          <p>{t().gaps.dlcsHint}</p>
          {games.map((game) => (
            <section key={game.id} aria-label={game.title}>
              <button type="button" className={css.game} onClick={() => openItem(game.id)}>
                {game.title}
              </button>
              <ul>
                {game.dlcs.map((dlc) => (
                  <li key={dlc.id}>
                    <button type="button" className={css.dlc} aria-pressed={dlc.played} onClick={() => editItem(game.id, toggleDlc(dlc.id))}>
                      <span className={css.tick} aria-hidden="true">
                        {dlc.played && <Icon name="check" size={16} />}
                      </span>
                      {dlc.title}
                    </button>
                  </li>
                ))}
              </ul>
              <button type="button" className={css.done} onClick={() => editItem(game.id, checkDlcs)}>
                {game.dlcs.some((d) => d.played) ? t().quotes.done : t().gaps.dlcsNone}
              </button>
            </section>
          ))}
        </details>
      )}
    </>
  );
}
