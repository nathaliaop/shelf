"use client";

import { useEffect, useState } from "react";
import { create } from "zustand";
import { checkDlcs, dlcsChecked, dlcsToCheck, guessDlcs, keepDlc, needsGuess, toggleDlc } from "@/domain/dlc";
import { isGame } from "@/domain/kinds";
import type { MediaItem } from "@/domain/types";
import { useLibrary } from "@/features/shared/hooks";
import { t } from "@/i18n";
import { askDlcs, hasDlcsKept } from "@/services/about";
import { STANDALONE } from "@/services/capabilities";
import { markLooked, notLooked, takeOwned } from "@/services/imports/steamOwned";
import { editItem, useShelf } from "@/store/shelfStore";
import { openItem } from "@/store/uiStore";
import { Icon } from "@/ui/Icon";
import css from "./DlcCheck.module.css";

type Looking = { done: number; total: number } | null;
/** The store asks for a rest after this many no's in a row. What is left waits for the next time. */
const ENOUGH = 3;

const useLook = create<{ looking: Looking }>(() => ({ looking: null }));
let running = false;

/** Goes through the games you started, one at a time, and marks the DLCs you have in each. Only one goes at a time. */
async function lookThrough(): Promise<void> {
  // The ones that were here before, or whose game you had not started yet.
  for (const item of useShelf.getState().library.items) if (needsGuess(item)) editItem(item.id, guessDlcs);
  if (STANDALONE || running) return;
  running = true;
  const all = useShelf.getState().library.items.filter(isGame);
  const games = notLooked(all.filter((i) => i.status !== "queued"));
  let failed = 0;
  for (const [done, game] of games.entries()) {
    useLook.setState({ looking: { done, total: games.length } });
    const known = await askDlcs(game).catch(() => null);
    if (known) {
      failed = 0;
      for (const dlc of takeOwned(known)) editItem(game.id, keepDlc(dlc));
      markLooked(game.id);
    } else if (++failed === ENOUGH) break;
  }
  useLook.setState({ looking: null });
  // Then the rest, without a word, so any game opens with its DLCs in place.
  for (const game of all.filter((i) => !hasDlcsKept(i))) {
    if (failed === ENOUGH) break;
    failed = (await askDlcs(game).then(() => true, () => false)) ? 0 : failed + 1;
  }
  running = false;
}

/** The userscript leaves Steam's list a moment after the page opens. */
const LEFT_BY_THEN = 5000;
/** Looks by itself while you do something else, so what is new shows without opening the list. */
export function useDlcLook(): void {
  useEffect(() => {
    const timer = setTimeout(() => void lookThrough(), LEFT_BY_THEN);
    return () => clearTimeout(timer);
  }, []);
}

interface ToCheck {
  games: MediaItem[];
  /** Gone through already. They stay at hand, folded, for when a tick went wrong. */
  checked: MediaItem[];
  looking: Looking;
  onTick: (id: string) => void;
  onDone: () => void;
}
/** A game stays under your finger until "Done", even with its last DLC ticked. */
export function useDlcsToCheck(): ToCheck {
  const [ticked, setTicked] = useState<string[]>([]);
  useEffect(() => void lookThrough(), []);
  const looking = useLook((s) => s.looking);
  const { items } = useLibrary();
  return { games: dlcsToCheck(items, ticked), checked: dlcsChecked(items, ticked), looking, onTick: (id) => setTicked((ids) => [...ids, id]), onDone: () => setTicked([]) };
}

function Games({ games, onTick }: { games: MediaItem[]; onTick?: (id: string) => void }) {
  return (
    <>
      {games.map((game) => (
        <section key={game.id} aria-label={game.title}>
          <button type="button" className={css.game} onClick={() => openItem(game.id)}>
            {game.title}
          </button>
          <ul>
            {game.dlcs.map((dlc) => (
              <li key={dlc.id}>
                <button type="button" className={css.dlc} aria-pressed={dlc.played} onClick={() => {
                    onTick?.(game.id);
                    editItem(game.id, toggleDlc(dlc.id));
                  }}>
                  <span className={css.tick} aria-hidden="true">
                    {dlc.played && <Icon name="check" size={16} />}
                  </span>
                  {dlc.title}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

/** The ones of games you played come ticked. One button at the end closes the list, and what has no tick was not played. */
export function DlcCheck({ games, checked, looking, onTick, onDone }: ToCheck) {
  return (
    <>
      {looking && <p role="status">{t().gaps.dlcsLooking(looking.done, looking.total)}</p>}
      {games.length > 0 && (
        <details className={css.check}>
          <summary>
            {t().gaps.dlcs} · {games.length}
          </summary>
          <p>{t().gaps.dlcsHint}</p>
          <Games games={games} onTick={onTick} />
          <button type="button" className={css.done} onClick={() => {
              for (const game of games) editItem(game.id, checkDlcs);
              onDone();
            }}>
            {t().quotes.done}
          </button>
        </details>
      )}
      {checked.length > 0 && (
        <details className={css.check}>
          <summary>
            {t().gaps.dlcsChecked} · {checked.length}
          </summary>
          <Games games={checked} />
        </details>
      )}
    </>
  );
}
