import { today } from "@/domain/dates";
import { minsOn } from "@/domain/progress";
import { editItem, editSettings, putItems, useShelf } from "@/store/shelfStore";
import { STANDALONE } from "./capabilities";
import { applySteam, bringSteam, fetchSteamAchievements, fetchSteamLibrary, matchSteam, steamItemId, type SteamAchievements } from "./imports/steam";

const EVERY = 6 * 3_600_000;
/** After no answer, so a bad day of Steam's is not asked about at every change. */
const RETRY = 15 * 60_000;
let tried = 0;
let looking = false;

/**
 * Once you have synced, Steam is followed by itself: new hours and achievements a few times a day, and the games you play for the first time.
 * One you left out of the list, or took off the shelf, only comes if you play it again.
 */
export async function findSteamNews(): Promise<void> {
  const { library, demo } = useShelf.getState();
  const { steamId, lastSteamSync } = library.settings;
  const now = Date.now();
  if (STANDALONE || demo || looking || !steamId || !lastSteamSync) return;
  if (now - Date.parse(lastSteamSync) < EVERY || now - tried < RETRY) return;
  looking = true;
  tried = now;
  const achievementsOf = (appId: string): Promise<SteamAchievements> => fetchSteamAchievements(steamId, appId).catch(() => []);
  try {
    const { tracked, untracked } = matchSteam(library, await fetchSteamLibrary(steamId));
    for (const { item, game } of tracked) {
      if (game.playtimeMins <= minsOn(item, "Steam") + minsOn(item, "Steam Deck")) continue;
      editItem(item.id, applySteam(game, await achievementsOf(game.appId), today()));
    }
    for (const game of untracked) {
      const removed = library.tombstones[steamItemId(game.appId)];
      const since = Math.max(Date.parse(lastSteamSync), removed ? Date.parse(removed) : 0);
      if ((game.lastPlayed ?? 0) * 1000 > since) putItems([bringSteam(game, await achievementsOf(game.appId), today())]);
    }
    editSettings({ lastSteamSync: new Date(now).toISOString() });
  } catch {
    // Offline, or the library is private: the button in Settings says which.
  } finally {
    looking = false;
  }
}
