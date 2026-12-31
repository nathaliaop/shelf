"use client";

import { useEffect, useRef, useState } from "react";
import { t } from "@/i18n";
import { errorText, serverErrorText } from "@/i18n/errors";
import { hours } from "@/i18n/format";
import { steamItemId } from "@/domain/graves";
import { isComplete100 } from "@/domain/progress";
import type { MediaItem } from "@/domain/types";
import { joined } from "@/features/shared/describe";
import { useLibrary, useToday } from "@/features/shared/hooks";
import { applySteam, bringSteam, fetchSteamAchievements, fetchSteamLibrary, matchSteam, STEAM_STATES, steamStateOf, wasLeftOut, type SteamAchievements, type SteamGame, type SteamState } from "@/services/imports/steam";
import { editSettings, leaveOut, putItems, useShelf } from "@/store/shelfStore";
import { notify } from "@/store/toastStore";
import { closeDialog, goSection } from "@/store/uiStore";
import { Button } from "@/ui/Button";
import { CheckBox } from "@/ui/marks";
import { Select } from "@/ui/Select";
import { Sheet } from "@/ui/Sheet";
import css from "./Imports.module.css";

const AT_ONCE = 4;

/** What is new comes first, and what you once left out waits at the end. */
const GROUPS = ["active", "queued", "dropped", "complete", "finished", "unplayed", "leftOut"] as const;
type Group = (typeof GROUPS)[number];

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
  const lastSync = useShelf((s) => s.library.settings.lastSteamSync);
  const [games, setGames] = useState<SteamGame[] | null>(null);
  const [left, setLeft] = useState<Set<string>>(new Set());
  /** The guesses you corrected. */
  const [said, setSaid] = useState<Record<string, SteamState>>({});
  const [unlocked, setUnlocked] = useState<Record<string, SteamAchievements>>({});
  /** How many new games were looked at. The list waits for all of them, so none changes its place under your finger. */
  const [seen, setSeen] = useState(0);
  const asked = useRef(new Map<string, Promise<SteamAchievements>>());
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!steamId) return;
    let current = true;
    fetchSteamLibrary(steamId).then(
      (list) => {
        if (!current) return;
        setLeft(new Set(list.filter((g) => wasLeftOut(g, useShelf.getState().library)).map((g) => g.appId)));
        setGames(list);
      },
      (e: unknown) => current && setError(errorText(e, serverErrorText("unavailable", "Steam"))),
    );
    return () => {
      current = false;
    };
  }, [steamId, lastSync]);

  const { tracked, untracked, unplayed } = matchSteam(library, games ?? []);
  const chosen = [...untracked, ...unplayed].filter((g) => !left.has(g.appId));
  /** Asked once for each game. One that failed is asked again. */
  const achievementsOf = (appId: string): Promise<SteamAchievements> => {
    const before = asked.current.get(appId);
    if (before) return before;
    const answer = fetchSteamAchievements(steamId, appId);
    asked.current.set(appId, answer);
    answer.catch(() => asked.current.delete(appId));
    return answer;
  };
  // Only the achievements tell which ones are at 100%.
  useEffect(() => {
    let current = true;
    setSeen(0);
    void inBatches(untracked, async ({ appId }) => {
      if (!current) return;
      const found = await achievementsOf(appId).catch(() => []);
      if (!current) return;
      setUnlocked((all) => ({ ...all, [appId]: found }));
      setSeen((n) => n + 1);
    });
    return () => {
      current = false;
    };
    // Once for each library that arrives.
  }, [games]); // eslint-disable-line react-hooks/exhaustive-deps
  /** Those never played have nothing to look at, so they are counted along with the others: from 1 up to all that came. */
  const coming = games ? untracked.length + unplayed.length : 0;
  const ready = seen >= untracked.length;
  const come = (game: SteamGame, word?: SteamState): MediaItem => bringSteam(game, unlocked[game.appId] ?? [], now, word);
  /** By what was guessed, so a game you correct stays where it is. */
  const groupOf = (game: SteamGame): Group => {
    if (wasLeftOut(game, library)) return "leftOut";
    if (!game.playtimeMins) return "unplayed";
    const item = come(game);
    const state = steamStateOf(item);
    return isComplete100(item) ? "complete" : state === "hunting" ? "finished" : state;
  };
  const groups = ready ? GROUPS.map((group) => ({ group, list: [...untracked, ...unplayed].filter((g) => groupOf(g) === group) })).filter(({ list }) => list.length > 0) : [];
  const sync = async (): Promise<void> => {
    setBusy(true);
    const work: { game: SteamGame; item?: MediaItem }[] = [...tracked, ...chosen.map((game) => ({ game }))];
    let failures = 0;
    const updated = await inBatches(work, async ({ item, game }): Promise<MediaItem> => {
      const achievements = await achievementsOf(game.appId).catch(() => {
        failures++;
        return [];
      });
      return item ? applySteam(game, achievements, now)(item) : bringSteam(game, achievements, now, said[game.appId]);
    });
    putItems(updated);
    leaveOut(unplayed.filter((g) => left.has(g.appId)).map((g) => steamItemId(g.appId)));
    if (failures) notify(t().imports.steamPartial(failures, work.length));
    editSettings({ lastSteamSync: new Date().toISOString() });
    // The games themselves are the proof that they came.
    goSection("play");
  };

  return (
    <Sheet title={t().common.syncSteam} onClose={closeDialog}>
      {error && <p role="alert">{error}</p>}
      {steamId && !error && (!games || !ready) && <p>{t().imports.steamLooking(Math.max(1, Math.floor((seen / untracked.length) * coming)), coming)}</p>}
      {games && ready && (
        <>
          {tracked.length > 0 && <p>{t().imports.steamTracked(tracked.length)}</p>}
          {chosen.length > 0 && <p>{t().imports.steamNew(chosen.length)}</p>}
          {!tracked.length && !untracked.length && !unplayed.length && <p>{t().imports.steamNone}</p>}
          {groups.map(({ group, list }) => (
            <section key={group}>
              <h3>
                {joined(group === "complete" ? "100%" : t().imports.steamGroups[group], list.length)}
              </h3>
              <ul className={css.list}>
                {list.map((g) => {
                  const item = come(g, said[g.appId]);
                  const nameOf = (state: SteamState): string => (state === "finished" && isComplete100(item) ? "100%" : t().imports.steamStates[state]);
                  return (
                    <li key={g.appId}>
                      <CheckBox
                        checked={!left.has(g.appId)}
                        onChange={() => {
                          const next = new Set(left);
                          if (!next.delete(g.appId)) next.add(g.appId);
                          setLeft(next);
                        }}
                      >
                        {g.name}
                        {g.playtimeMins > 0 && <small>{joined(hours(g.playtimeMins), g.deckMins > 0 && `Steam Deck ${hours(g.deckMins)}`)}</small>}
                      </CheckBox>
                      {!left.has(g.appId) && (
                        <Select
                          bare
                          label={t().imports.steamStateOf(g.name)}
                          value={steamStateOf(item)}
                          onChange={(state) => setSaid({ ...said, [g.appId]: state })}
                          options={STEAM_STATES.filter((state) => state !== "hunting" || !isComplete100(item)).map((value) => ({ value, label: nameOf(value) }))}
                        />
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          <div className={css.stay}>
            <Button disabled={busy || !(tracked.length + chosen.length)} onClick={() => void sync()}>
              {busy ? t().imports.syncing : tracked.length ? t().imports.steamSync(tracked.length + chosen.length) : t().imports.steamAdd(chosen.length)}
            </Button>
          </div>
        </>
      )}
    </Sheet>
  );
}
