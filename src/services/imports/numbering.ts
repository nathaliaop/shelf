import type { Episode } from "@/domain/types";
import type { PastEpisode } from "./history";

const inOrder = (a: { season: number; number: number }, b: { season: number; number: number }): number => a.season - b.season || a.number - b.number;

/** A few episodes the catalogue lacks are just missing. More than that, and the seasons are cut in other places. */
const MISSING = 2;

/** Whether every season seen starts at its first episode and skips none. */
function isUnbroken(seen: PastEpisode[]): boolean {
  return seen.every((e, i) => {
    const before = seen[i - 1];
    return before?.season === e.season ? e.number === before.number + 1 : e.number === 1 && e.season === (before?.season ?? 0) + 1;
  });
}

/**
 * Catalogues cut long shows into seasons differently: 366 episodes in one season here, in seventeen there.
 * When the numbers do not fit, the episodes are matched by their order instead.
 */
export function fitNumbers(episodes: PastEpisode[], listed: Episode[]): PastEpisode[] {
  const ids = new Set(listed.map((e) => e.id));
  const strange = episodes.filter((e) => !ids.has(`s${e.season}e${e.number}`)).length;
  if (!listed.length || strange <= MISSING) return episodes;
  const seen = [...episodes].sort(inOrder);
  if (!isUnbroken(seen)) return episodes;
  const order = [...listed].sort(inOrder);
  return seen.slice(0, order.length).map((e, i) => ({ ...e, season: order[i]!.season, number: order[i]!.number }));
}
