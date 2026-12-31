import { isGame } from "./kinds";
import { readerItemId } from "./reader";
import { normalizeTitle } from "./text";
import type { MediaItem } from "./types";

/** The same on every device, so two of them never bring one game twice. */
export const steamItemId = (appId: string): string => `steam-${appId}`;
export const nxItemId = (id: string): string => `nx-${id}`;
const gameNamed = (title: string): string => `game-${normalizeTitle(title)}`;

/** Every name a deleted title is remembered by, so what brings titles by itself knows it however it was added. */
export const gravesOf = (item: MediaItem): string[] => [
  item.id,
  ...(item.reader ? [readerItemId(item.reader.id)] : []),
  ...(isGame(item) ? [gameNamed(item.title)] : []),
  ...(item.source === "steam" && item.externalId ? [steamItemId(item.externalId)] : []),
  ...(item.source === "nx" && item.externalId ? [nxItemId(item.externalId)] : []),
];

/** When this game of Steam's was last taken off the shelf. */
export function gameRemovedAt(tombstones: Record<string, string>, game: { appId: string; name: string }): string | null {
  return [tombstones[steamItemId(game.appId)], tombstones[gameNamed(game.name)]].reduce<string | null>((last, at) => (at && (!last || at > last) ? at : last), null);
}

/** When this Switch game was last taken off the shelf. */
export function nxRemovedAt(tombstones: Record<string, string>, game: { id: string; name: string }): string | null {
  return [tombstones[nxItemId(game.id)], tombstones[gameNamed(game.name)]].reduce<string | null>((last, at) => (at && (!last || at > last) ? at : last), null);
}
