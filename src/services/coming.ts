import { z } from "zod";
import type { IsoDate, MediaItem } from "@/domain/types";
import { locale } from "@/i18n";
import { useLookup } from "./about";
import { callApi } from "./http";
import { lasting } from "./lasting";
import { hitToItem, isSameTitle } from "./search";
import { searchHitSchema } from "./search/types";

const answer = z.object({ movies: z.array(z.object({ hit: searchHitSchema, date: z.iso.date() })) });
const kept = lasting("shelf:coming", (value) => answer.safeParse(value).data, 2);

/** Movies about to come out near you that you do not have yet, as they would go on the shelf. */
export function useComing(country: string, now: IsoDate, items: MediaItem[]): MediaItem[] {
  const path = `/api/coming?${new URLSearchParams({ country, from: now, lang: locale() })}`;
  const { value } = useLookup(kept, path, () => callApi(path, answer));
  return (value?.movies ?? [])
    .filter(({ date }) => date > now)
    .map(({ hit, date }) => ({ ...hitToItem(hit), releaseDate: date }))
    .filter((movie) => !items.some((mine) => isSameTitle(mine, movie)));
}
