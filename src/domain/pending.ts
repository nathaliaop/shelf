import { gapsOf } from "./gaps";
import type { MediaItem } from "./types";

/** A date is not here: whoever finishes a title without one may not remember it, and that is fine. */
const WORTH_A_DOT = new Set(["cover", "country"]);

/** What waits for an answer only you have, one name for each thing, so a new one is told from one already seen. */
export const pendingIn = (items: MediaItem[]): string[] => [
  ...gapsOf(items).flatMap(({ gap, items: lacking }) => (WORTH_A_DOT.has(gap) ? lacking.map((i) => `${gap}:${i.id}`) : [])),
  ...items.flatMap((i) => (i.status === "queued" ? [] : i.dlcs.filter((d) => !d.checked).map((d) => `dlc:${i.id}:${d.id}`))),
];
