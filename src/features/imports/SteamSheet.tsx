"use client";

import { useEffect, useState } from "react";
import { t } from "@/i18n";
import { errorText, serverErrorText } from "@/i18n/errors";
import { hours } from "@/i18n/format";
import type { MediaItem } from "@/domain/types";
import { joined } from "@/features/shared/describe";
import { useLibrary, useToday } from "@/features/shared/hooks";
import { applySteam, fetchSteamAchievements, fetchSteamLibrary, matchSteam, steamItem, type SteamGame } from "@/services/imports/steam";
import { editSettings, putItems, useShelf } from "@/store/shelfStore";
import { notify } from "@/store/toastStore";
import { closeDialog, openSide } from "@/store/uiStore";
import { Button } from "@/ui/Button";
import { CheckBox } from "@/ui/marks";
import { Sheet } from "@/ui/Sheet";
import css from "./Imports.module.css";

const AT_ONCE = 4;

/** Runs a few at a time, so a big library does not trip Steam's limits. */
async function inBatches<T, R>(list: T[], work: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = [];
  for (let i = 0; i < list.length; i += AT_ONCE) results.push(...(await Promise.all(list.slice(i, i + AT_ONCE).map(work))));
  return results;
}

export function SteamSheet() {
  const library = useLibrary();
  const now = useToday();
  const steamId = useShelf((s) => s.library.settings.steamId);
  const [games, setGames] = useState<SteamGame[] | null>(null);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!steamId) return;
    let current = true;
    fetchSteamLibrary(steamId).then(
      (list) => current && setGames(list),
      (e: unknown) => current && setError(errorText(e, serverErrorText("unavailable", "Steam"))),
    );
    return () => {
      current = false;
    };
  }, [steamId]);

  const { tracked, untracked } = matchSteam(library, games ?? []);
  const sync = async (): Promise<void> => {
    setBusy(true);
    const work = [...tracked, ...untracked.filter((g) => chosen.has(g.appId)).map((game) => ({ game, item: steamItem(game) }))];
    let failures = 0;
    const updated = await inBatches(work, async ({ item, game }): Promise<MediaItem> => {
      const achievements = await fetchSteamAchievements(steamId, game.appId).catch(() => {
        failures++;
        return [];
      });
      return applySteam(game, achievements, now)(item);
    });
    putItems(updated, t().imports.steamDone(updated.length));
    if (failures) notify(t().imports.steamPartial(failures, work.length));
    editSettings({ lastSteamSync: new Date().toISOString() });
    closeDialog();
  };

  return (
    <Sheet title={t().common.syncSteam} onClose={closeDialog}>
      {!steamId && (
        <>
          <p>{t().imports.steamNeedsId}</p>
          <Button onClick={() => openSide("settings")}>{t().imports.openSettings}</Button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {steamId && !games && !error && <p>{t().imports.steamLooking}</p>}
      {games && (
        <>
          <p>{tracked.length ? t().imports.steamTracked(tracked.length) : t().imports.steamNone}</p>
          <ul className={css.list}>
            {untracked.slice(0, 60).map((g) => (
              <li key={g.appId}>
                <CheckBox
                  checked={chosen.has(g.appId)}
                  onChange={() => {
                    const next = new Set(chosen);
                    if (!next.delete(g.appId)) next.add(g.appId);
                    setChosen(next);
                  }}
                >
                  {g.name}
                </CheckBox>
                <strong>{joined(hours(g.playtimeMins), g.deckMins > 0 && `Steam Deck ${hours(g.deckMins)}`)}</strong>
              </li>
            ))}
          </ul>
          <Button disabled={busy || !(tracked.length + chosen.size)} onClick={() => void sync()}>
            {busy ? t().imports.syncing : t().imports.steamSync(tracked.length + chosen.size)}
          </Button>
        </>
      )}
    </Sheet>
  );
}
