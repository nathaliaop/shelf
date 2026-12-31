import { MOTIFS, LEARNT } from "./schema";
import type { Library, MediaItem, Motif, Run, Settings } from "./types";

export const newId = (): string =>
  globalThis.crypto?.randomUUID?.() ?? `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export function hash(text: string): number {
  let h = 2166136261;
  for (const char of text) h = Math.imul(h ^ (char.codePointAt(0) ?? 0), 16777619);
  return h >>> 0;
}

/** Every title without a cover gets its own little cut-paper drawing, always the same one. */
export function artFor(title: string): { motif: Motif; tone: number } {
  const h = hash(title);
  return { motif: MOTIFS[h % MOTIFS.length] ?? "star", tone: (h >>> 8) % 8 };
}

export function makeRun(patch: Partial<Run> = {}): Run {
  return {
    id: newId(),
    number: 1,
    startedAt: null,
    finishedAt: null,
    progress: 0,
    percent: null,
    lastAt: null,
    timeMins: 0,
    notes: "",
    edition: "",
    location: null,
    venue: "",
    watchedWith: [],
    watched: [],
    ...patch,
  };
}

export function makeItem(patch: Pick<MediaItem, "kind" | "title"> & Partial<MediaItem>): MediaItem {
  const now = new Date().toISOString();
  return {
    id: newId(),
    knows: LEARNT.length,
    subtitle: "",
    creator: "",
    year: null,
    coverUrl: null,
    country: null,
    art: artFor(patch.title),
    source: "manual",
    externalId: null,
    format: null,
    platform: null,
    provider: "",
    status: "queued",
    favorite: false,
    pinned: false,
    later: false,
    endless: false,
    withWhom: [],
    episodeWith: {},
    missables: "",
    totalUnits: null,
    totalVolumes: null,
    currentVolume: null,
    releaseDate: null,
    audioMins: null,
    deckMins: 0,
    alsoOn: [],
    alsoIn: [],
    edition: "",
    deck: null,
    minsPerUnit: null,
    episodes: [],
    lessonTitles: {},
    modules: [],
    achievements: [],
    achievementTotals: null,
    checklist: [],
    dlcs: [],
    removedQuotes: [],
    unknown: [],
    completedAt: null,
    goal100: null,
    highlights: [],
    reader: null,
    runs: [],
    createdAt: now,
    updatedAt: now,
    ...patch,
  };
}

export const defaultSettings = (): Settings => ({
  theme: "auto",
  language: "auto",
  homeCountry: "BR",
  weeklyBackup: true,
  steamId: "",
  readerKey: "",
  lastSteamSync: null,
  lastNxImport: null,
  // The epoch, so untouched defaults never win a merge against real settings.
  updatedAt: new Date(0).toISOString(),
});

export const emptyLibrary = (): Library => ({
  version: 1,
  items: [],
  plan: [],
  settings: defaultSettings(),
  tombstones: {},
});

/** The same book in another edition: what the catalogue says of it, and nothing of your reading. */
export const anotherEdition = ({ source, externalId, kind, title, subtitle, creator, year, country, coverUrl, totalUnits, totalVolumes, minsPerUnit, art }: MediaItem): MediaItem =>
  makeItem({ source, externalId, kind, title, subtitle, creator, year, country, coverUrl, totalUnits, totalVolumes, minsPerUnit, art });
