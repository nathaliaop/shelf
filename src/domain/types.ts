import type { z } from "zod";
import type {
  achievementSchema,
  dlcSchema,
  BOOK_FORMATS,
  checklistEntrySchema,
  episodeSchema,
  highlightSchema,
  copySchema,
  GAME_FORMATS,
  librarySchema,
  MEDIA_KINDS,
  mediaItemSchema,
  MOTIFS,
  planItemSchema,
  PLATFORMS,
  QUARTERS,
  runSchema,
  settingsSchema,
  SOURCES,
  STATUSES,
} from "./schema";

export type MediaKind = (typeof MEDIA_KINDS)[number];
export type Status = (typeof STATUSES)[number];
export type Platform = (typeof PLATFORMS)[number];
export type BookFormat = (typeof BOOK_FORMATS)[number];
export type GameFormat = (typeof GAME_FORMATS)[number];
export type Copy = z.infer<typeof copySchema>;
export type Format = BookFormat | GameFormat;
export type Source = (typeof SOURCES)[number];
export type Quarter = (typeof QUARTERS)[number];
export type Motif = (typeof MOTIFS)[number];

export type Episode = z.infer<typeof episodeSchema>;
export type Run = z.infer<typeof runSchema>;
export type Achievement = z.infer<typeof achievementSchema>;
export type Dlc = z.infer<typeof dlcSchema>;
export type ChecklistEntry = z.infer<typeof checklistEntrySchema>;
export type MediaItem = z.infer<typeof mediaItemSchema>;
export type PlanItem = z.infer<typeof planItemSchema>;
export type Settings = z.infer<typeof settingsSchema>;
export type Library = z.infer<typeof librarySchema>;

/** The three things you can do with a story. */
export type Medium = "read" | "watch" | "play";
/** Archive and Add categories. */
export type Category = "books" | "manga" | "tv" | "movies" | "anime" | "courses" | "games";
/** `YYYY-MM-DD`, in the reader's own time zone. */
export type IsoDate = string;
export type Highlight = z.infer<typeof highlightSchema>;
