import { z } from "zod";

/** Single source of truth for everything shelf stores. Types are inferred from these schemas. */

export const MEDIA_KINDS = [
  "book_fiction",
  "book_nonfiction",
  "book_growth",
  "book_technical",
  "manga",
  "tv",
  "movie",
  "anime_tv",
  "anime_movie",
  "course",
  "game",
] as const;
export const STATUSES = ["active", "queued", "finished", "dropped"] as const;
export const PLATFORMS = [
  "Steam Deck",
  "Steam",
  "Switch 2",
  "Switch 1",
  "PS5",
  "PS Vita",
  "VR",
  "Anbernic",
  "3DS",
  "Other",
] as const;
export const BOOK_FORMATS = ["Physical", "Ebook", "Audiobook"] as const;
export const GAME_FORMATS = ["Physical", "Digital"] as const;
/** Any way to own a title. */
export const FORMATS = ["Physical", "Ebook", "Audiobook", "Digital"] as const;
export const SOURCES = ["tmdb", "anilist", "openlibrary", "rawg", "steam", "nx", "manual"] as const;
export const QUARTERS = ["Q1", "Q2", "Q3", "Q4"] as const;
export const MOTIFS = [
  "arch",
  "sun",
  "wave",
  "door",
  "star",
  "flame",
  "peak",
  "leaf",
  "crown",
  "moon",
  "grid",
  "eye",
] as const;

export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const count = z.number().int().nonnegative();

export const episodeSchema = z.object({
  /** Stable key, `s2e5`. */
  id: z.string(),
  season: count,
  number: count,
  /** Empty until it has a name of its own. */
  title: z.string(),
  mins: count,
  airDate: isoDate.nullable(),
});

/** One copy of a book. Its edition has a name only when it is not the ordinary one. */
export const copySchema = z.object({ format: z.enum(FORMATS), edition: z.string() });

export const runSchema = z.object({
  id: z.string(),
  number: z.number().int().positive(),
  startedAt: isoDate.nullable(),
  finishedAt: isoDate.nullable(),
  /** The last time you were at it, when a console said so. Without it, an open run counts as going on. */
  lastAt: isoDate.nullable().default(null),
  /** Pages, chapters, lessons or percent. Series count their watched episodes instead. */
  progress: count,
  /** An ebook's own percentage, when that is what was typed. Pages are then worked out from it. */
  percent: count.max(100).nullable().default(null),
  timeMins: count,
  notes: z.string(),
  /** The special edition it was read in, if it was one. */
  edition: z.string().default(""),
  location: z.enum(["theater", "home"]).nullable(),
  venue: z.string(),
  watchedWith: z.array(z.string()),
  watched: z.array(z.object({ episodeId: z.string(), at: isoDate.nullable() })),
});

export const achievementSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  iconUrl: z.string().nullable(),
  /** Global unlock rate, in percent. */
  rarity: z.number().nullable(),
  unlocked: z.boolean(),
  unlockedAt: isoDate.nullable(),
});

export const checklistEntrySchema = z.object({ id: z.string(), label: z.string(), done: z.boolean() });

export const countryCode = z.string().regex(/^[A-Z]{2}$/);

/** A passage of a book worth keeping. */
export const highlightSchema = z.object({
  id: z.string(),
  text: z.string().min(1),
  note: z.string(),
  chapter: z.string(),
  /** As the copy numbers it: some e-books count in roman numerals. */
  page: z.string().nullable(),
  at: isoDate.nullable(),
  /** Marked to look up later, or just to keep. */
  kind: z.enum(["quote", "lookup"]),
  starred: z.boolean(),
  /** From the e-reader, which has it too. */
  synced: z.boolean(),
  /** Corrected here, so the e-reader no longer changes it or takes it away. */
  edited: z.boolean().default(false),
  /** Looked up already. */
  done: z.boolean().default(false),
});

/** Valve's words, best first. */
export const DECK_VALVE = ["verified", "playable", "unsupported"] as const;
/** ProtonDB's words, best first. */
export const DECK_PLAYERS = ["native", "platinum", "gold", "silver", "bronze", "borked"] as const;
/** What Valve's test says to expect, the ones you can do something about first. */
export const DECK_NOTES = ["smallText", "controls", "gamepadOff", "keyboard", "launcher", "resolution", "slow", "glyphs", "exit", "warning", "online", "firstOnline", "antiCheat", "tooHeavy", "system"] as const;
export const deckReportSchema = z.object({
  /** Valve's own test. Null when it has not tested the game. */
  valve: z.enum(DECK_VALVE).nullable(),
  /** What players report on ProtonDB. */
  players: z.enum(DECK_PLAYERS).nullable(),
  notes: z.array(z.enum(DECK_NOTES)).default([]),
  /** Sold for the Mac too. Null when Steam did not say. */
  mac: z.boolean().nullable().default(null),
  /** Its number on Steam, which ProtonDB uses too. */
  app: z.string().nullable().default(null),
  at: isoDate,
});
export type DeckReport = z.infer<typeof deckReportSchema>;

/** A DLC you have. The store lists the others when asked. `checked` is that you said whether you played it, so "not yet asked" is not "not played". `guessed` is that shelf already took its guess, so a tick you take off stays off. */
export const dlcSchema = z.object({ id: z.string(), title: z.string(), coverUrl: z.string().nullable(), played: z.boolean(), checked: z.boolean().default(false), guessed: z.boolean().default(false) });

/** What a title can be missing, in the order it is told. */
export const GAPS = ["cover", "date", "country"] as const;

/**
 * What titles learnt to keep, in order. A page left open since before drops what it does not know, so each title says how much of this the page that saved it knew.
 * Something new to keep goes in a list of its own, at the end.
 */
export const LEARNT = [["withWhom", "episodeWith", "dlcs", "unknown"]] as const;

export const mediaItemSchema = z.object({
  id: z.string(),
  /** How many of `LEARNT` the page that last saved it knew. */
  knows: count.default(0),
  kind: z.enum(MEDIA_KINDS),
  title: z.string().min(1),
  subtitle: z.string(),
  creator: z.string(),
  year: z.number().int().nullable(),
  coverUrl: z.string().nullable(),
  /** Where it comes from, as a two-letter code. For a book, the author's country. Null when nobody knows. */
  country: countryCode.nullable().default(null),
  art: z.object({ motif: z.enum(MOTIFS), tone: z.number().int().min(0).max(7) }),
  source: z.enum(SOURCES),
  externalId: z.string().nullable(),
  format: z.enum(["Physical", "Ebook", "Audiobook", "Digital"]).nullable(),
  /** Diaries from before "Other" said PC or Xbox. */
  platform: z.preprocess((v) => (v === "PC" || v === "Xbox" ? "Other" : v), z.enum(PLATFORMS).nullable()),
  provider: z.string(),
  status: z.enum(STATUSES),
  favorite: z.boolean(),
  /** Kept on top of what is going on. Only shows while the title is active. */
  pinned: z.boolean().default(false),
  /** Still being watched, but not now: out of the way until an episode is ticked. */
  later: z.boolean().default(false),
  /** Ongoing game with no real ending (e.g. Just Dance, Mario Kart). */
  endless: z.boolean().default(false),
  /** Saved to do with someone. Empty for nearly everything. */
  withWhom: z.array(z.string()).default([]),
  /** Who was there for one episode, by its id. For shows where each one stands alone. */
  episodeWith: z.record(z.string(), z.array(z.string())).default({}),
  missables: z.string(),
  /** Pages, chapters or lessons. */
  totalUnits: count.nullable(),
  totalVolumes: count.nullable(),
  currentVolume: count.nullable(),
  /** Movies only: the day it comes out near you. */
  releaseDate: isoDate.nullable().default(null),
  /** How long the audiobook is. */
  audioMins: count.nullable().default(null),
  /** Steam games: how much of the time was on a Steam Deck. The rest was on a computer. */
  deckMins: count.default(0),
  /** Books and manga: other copies you have. `format` is the one you are reading. */
  alsoIn: z.array(copySchema.or(z.enum(FORMATS).transform((format) => ({ format, edition: "" })))).default([]),
  /** The name of the edition you are reading, when it is a special one. */
  edition: z.string().default(""),
  /** Games: the part of the time that was on platforms other than `platform`. */
  alsoOn: z.array(z.object({ platform: z.enum(PLATFORMS), mins: count })).default([]),
  /** Steam games: how it runs on a Steam Deck. */
  deck: deckReportSchema.nullable().default(null),
  /** Movie runtime, or minutes per lesson. */
  minsPerUnit: count.nullable(),
  episodes: z.array(episodeSchema),
  lessonTitles: z.record(z.string(), z.string()),
  /** Courses: headings, each over the lesson number it comes before. */
  modules: z.array(z.object({ before: count, title: z.string() })).default([]),
  achievements: z.array(achievementSchema),
  /** Totals reported by the platform when the detailed list is partial. */
  achievementTotals: z.object({ unlocked: count, total: count }).nullable(),
  checklist: z.array(checklistEntrySchema),
  dlcs: z.array(dlcSchema).default([]),
  completedAt: isoDate.nullable(),
  /** Games only: on the 100% page, because you put it there. */
  goal100: z.boolean().nullable().default(null),
  highlights: z.array(highlightSchema).default([]),
  /** Quotes removed here that the e-reader or the old notes still have, by id. They do not come back. */
  removedQuotes: z.array(z.string()).default([]),
  /** What you said nobody knows, so it is not asked about again. */
  unknown: z.array(z.enum(GAPS)).default([]),
  /** The last thing an e-reader said about this book. */
  reader: z.object({ id: z.string(), stamp: z.string(), at: z.string(), state: z.enum(STATUSES), percent: z.number().nullable(), timeMins: count }).nullable().default(null),
  runs: z.array(runSchema),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const planItemSchema = z.object({
  id: z.string(),
  itemId: z.string(),
  year: z.number().int(),
  quarter: z.enum(QUARTERS),
  rolledFrom: z.number().int().nullable(),
  updatedAt: z.string(),
});

export const settingsSchema = z.object({
  theme: z.enum(["auto", "light", "dark"]),
  /** Missing from diaries saved before there was a choice. */
  language: z.enum(["auto", "en", "pt"]).default("auto"),
  /** The country that counts as "ours" in Stats. */
  homeCountry: countryCode.default("BR"),
  /** An email with everything in it, on Sundays when something changed, for people signed in. */
  weeklyBackup: z.boolean().default(true),
  steamId: z.string(),
  /** Fingerprint of the key an e-reader sends its books with. The key itself is never kept. */
  readerKey: z.string().default(""),
  lastSteamSync: z.string().nullable(),
  lastNxImport: z.string().nullable(),
  updatedAt: z.string(),
});

export const librarySchema = z.object({
  version: z.literal(1),
  items: z.array(mediaItemSchema),
  // There was a fifth choice, "anytime". It now means being off the plan.
  plan: z.preprocess((all) => (Array.isArray(all) ? all.filter((p) => p?.quarter !== "anytime") : all), z.array(planItemSchema)),
  settings: settingsSchema,
  /** id -> when it was deleted, so a delete survives a sync with another device. */
  tombstones: z.record(z.string(), z.string()),
});
