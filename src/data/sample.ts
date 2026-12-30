import { addDays, daysBetween } from "@/domain/dates";
import { defaultSettings, makeItem, makeRun } from "@/domain/factory";
import type { Episode, IsoDate, Library, MediaItem } from "@/domain/types";
import { SAMPLE_COVERS } from "./sampleCovers";
import { SAMPLE_PLAN, SAMPLE_RECORDS, type SampleRecord, type SampleSeries } from "./sampleRecords";

/** The year the demo shelf was written for. */
export const SAMPLE_YEAR = 2026;

function buildEpisodes(series: SampleSeries, now: IsoDate): Episode[] {
  return Array.from({ length: series.total }, (_, i) => {
    const number = i + 1;
    const ahead = number - series.watched - series.ready;
    return {
      id: `s${series.season}e${number}`,
      season: series.season,
      number,
      title: series.titles[number] ?? "",
      mins: series.mins,
      // Relative to today, so there is always something new and something about to air.
      airDate: number <= series.watched ? null : ahead > 0 ? addDays(now, 3 + (ahead - 1) * 7) : addDays(now, ahead - 1),
    };
  });
}

function buildItem({ runs, series, ...record }: SampleRecord, stamp: string, now: IsoDate): MediaItem {
  const episodes = series ? buildEpisodes(series, now) : [];
  return makeItem({
    ...record,
    coverUrl: SAMPLE_COVERS[record.id] ?? null,
    episodes,
    createdAt: stamp,
    updatedAt: stamp,
    runs: runs.map((run) => {
      if (!series || !run.startedAt) return makeRun(run);
      const span = daysBetween(run.startedAt, run.finishedAt ?? addDays(run.startedAt, series.watched * 3));
      const watched = episodes.slice(0, series.watched).map((e, i) => ({
        episodeId: e.id,
        at: addDays(run.startedAt!, Math.round((i * span) / Math.max(1, series.watched - 1))),
      }));
      return makeRun({ ...run, watched, progress: watched.length });
    }),
  });
}

export function sampleLibrary(now: IsoDate): Library {
  const stamp = new Date(0).toISOString();
  return {
    version: 1,
    items: SAMPLE_RECORDS.map((r) => buildItem(r, stamp, now)),
    plan: SAMPLE_PLAN.map((p) => ({ ...p, updatedAt: stamp })),
    settings: defaultSettings(),
    tombstones: {},
  };
}

/** A sample opened before something new was kept about its titles gets it, and keeps whatever was tried out in it. */
export function placeSample(library: Library, now: IsoDate): Library {
  const known = new Map(SAMPLE_RECORDS.map((r) => [r.id, r]));
  const added = sampleLibrary(now).items.filter((s) => !library.tombstones[s.id] && !library.items.some((i) => i.id === s.id));
  return {
    ...library,
    items: [...added, ...library.items].map((i) => {
      const record = known.get(i.id);
      return {
        ...i,
        coverUrl: i.coverUrl ?? SAMPLE_COVERS[i.id] ?? null,
        country: i.country ?? record?.country ?? null,
        deckMins: i.deckMins || (record?.deckMins ?? 0),
        alsoOn: i.alsoOn.length ? i.alsoOn : (record?.alsoOn ?? []),
        alsoIn: i.alsoIn.length ? i.alsoIn : (record?.alsoIn ?? []),
        deck: i.deck ?? record?.deck ?? null,
        audioMins: i.audioMins ?? record?.audioMins ?? null,
        highlights: i.highlights.length ? i.highlights : (record?.highlights ?? []),
        reader: i.reader ?? record?.reader ?? null,
        goal100: i.goal100 ?? record?.goal100 ?? null,
      };
    }),
  };
}
