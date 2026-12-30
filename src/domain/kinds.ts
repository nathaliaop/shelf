import type { Category, MediaItem, MediaKind, Medium } from "./types";

/** What progress is counted in. Its words live in `src/i18n`. */
export type LoggedUnit = "pages" | "chapters" | "lessons";
export type Unit = LoggedUnit | "percent" | "minutes" | "episodes" | "achievements" | "goals";

interface KindInfo {
  medium: Medium;
  category: Category;
  /** Chapters and lessons are ticked one by one. Nobody reads the same number of pages twice, so books ask for the page instead. */
  unit?: { name: LoggedUnit; step: 1 | null; mins: number };
}

export const KINDS: Record<MediaKind, KindInfo> = {
  book_fiction: { medium: "read", category: "books", unit: { name: "pages", step: null, mins: 2 } },
  book_nonfiction: { medium: "read", category: "books", unit: { name: "pages", step: null, mins: 2 } },
  /** Read to learn something for life: money, habits, work. */
  book_growth: { medium: "read", category: "books", unit: { name: "pages", step: null, mins: 2 } },
  book_technical: { medium: "read", category: "books", unit: { name: "pages", step: null, mins: 3 } },
  manga: { medium: "read", category: "manga", unit: { name: "chapters", step: 1, mins: 7 } },
  tv: { medium: "watch", category: "tv" },
  movie: { medium: "watch", category: "movies" },
  anime_tv: { medium: "watch", category: "anime" },
  anime_movie: { medium: "watch", category: "anime" },
  course: { medium: "watch", category: "courses", unit: { name: "lessons", step: 1, mins: 30 } },
  game: { medium: "play", category: "games" },
};

export const CATEGORIES: readonly Category[] = ["books", "manga", "tv", "movies", "anime", "courses", "games"];

export const BOOK_KINDS = ["book_fiction", "book_nonfiction", "book_growth", "book_technical"] as const satisfies readonly MediaKind[];

type Kinded = Pick<MediaItem, "kind">;
export const isSeries = (i: Kinded): boolean => i.kind === "tv" || i.kind === "anime_tv";
export const isMovie = (i: Kinded): boolean => i.kind === "movie" || i.kind === "anime_movie";
export const isBook = (i: Kinded): boolean => KINDS[i.kind].category === "books";
export const isManga = (i: Kinded): boolean => i.kind === "manga";
export const isGame = (i: Kinded): boolean => i.kind === "game";
/** Technical books are looked things up in, rarely read whole. Like courses, they are study, and counted apart. */
export const isManual = (i: Kinded): boolean => i.kind === "book_technical";
export const LEISURE_BOOKS = BOOK_KINDS.filter((kind) => kind !== "book_technical");
export const isCourse = (i: Kinded): boolean => i.kind === "course";
export const categoryOf = (i: Kinded): Category => KINDS[i.kind].category;
export const mediumOf = (i: Kinded): Medium => KINDS[i.kind].medium;

/** Typed in with nothing but a name, so nobody but you knows the rest. */
export const isTypedIn = (item: Pick<MediaItem, "externalId" | "creator" | "year">): boolean => !item.externalId && !item.creator && !item.year;
/** Steam and the Switch 1 say where a game was played. The rest is what only you know: which copy you own, or anything at all about a title you typed in. */
export const hasOwnDetails = (item: MediaItem): boolean => isTypedIn(item) || isBook(item) || isManga(item) || isCourse(item) || (isGame(item) && item.source !== "steam" && item.source !== "nx");
