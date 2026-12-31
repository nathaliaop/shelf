import { create } from "zustand";
import type { ArchiveFilter } from "@/domain/archive";
import { today, yearOf } from "@/domain/dates";
import { categoryOf, isBook, isCourse, isGame, isManga } from "@/domain/kinds";
import type { Category, MediaItem, Quarter } from "@/domain/types";
import { addressOf, fromHash, HOME, makeRoute, sideFromHash, SWITCH_LINK, toHash, type Route, type Section, type SidePage } from "./routes";

export type Dialog =
  | { type: "item"; id: string }
  | { type: "add"; category: Category; plan?: { year: number; quarter: Quarter }; /** Another edition of this title. */ like?: string; /** One picked already. */ movie?: MediaItem }
  | { type: "nx"; code?: string }
  | { type: "steam" }
  | { type: "history" }
  | { type: "gaps" }
  | { type: "done"; id: string }
  | { type: "rollover"; year: number };

/** A page, how far down it was, and the one before it. */
interface CameFrom {
  route: Route;
  whole: boolean;
  y: number;
  before: CameFrom | null;
}

interface UiState {
  route: Route;
  /** The section was opened, not one of its tabs. */
  whole: boolean;
  /** Settings or About, shown in place of the route. */
  side: SidePage | null;
  year: number;
  /** One remembered filter per tab, keyed by route hash. */
  filters: Record<string, string>;
  archive: ArchiveFilter;
  archiveView: "list" | "grid";
  dialog: Dialog | null;
  /** The page you left for this one, to go back to. */
  cameFrom: CameFrom | null;
  /** What is being looked for on this section's shelves, or null when nothing is. */
  find: string | null;
  /** Just added: its row comes into sight. */
  arrived: string | null;
}

const ALL: ArchiveFilter = { category: "all", favorites: false };

export const useUi = create<UiState>()(() => ({
  route: HOME,
  whole: true,
  side: null,
  year: yearOf(today()),
  filters: {},
  archive: ALL,
  archiveView: "list",
  dialog: null,
  cameFrom: null,
  find: null,
  arrived: null,
}));
const set = useUi.setState;

/** Once the page is drawn. */
const comeBackTo = (y: number): void => void requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo?.({ top: y, behavior: "instant" })));

function show(hash: string): void {
  try {
    if (window.location.hash !== `#${hash}`) window.location.hash = hash;
  } catch {
    // Some embeds refuse to change the address; the app works without it.
  }
  window.scrollTo?.({ top: 0 });
}

/** Goes where a number or a heading leads, leaving a way back to it. */
export function follow(route: Route, filter?: string): void {
  const { route: from, whole, cameFrom } = useUi.getState();
  const y = window.scrollY;
  go(route, filter);
  // Narrowing the archive further still leads back to the number.
  set({ cameFrom: !whole && toHash(from) === toHash(route) ? cameFrom : { route: from, whole, y, before: cameFrom } });
}
/** From a heading to its own page. */
export function openTab(section: Section, tab: string): void {
  const route = makeRoute(section, tab);
  if (route) follow(route);
}
export function goBack(): void {
  const { cameFrom } = useUi.getState();
  if (!cameFrom) return;
  set({ route: cameFrom.route, whole: cameFrom.whole, side: null, dialog: null, cameFrom: cameFrom.before });
  show(addressOf(cameFrom.route, cameFrom.whole));
  comeBackTo(cameFrom.y);
}

export function go(route: Route, filter?: string): void {
  const hash = toHash(route);
  set((s) => ({ route, whole: false, side: null, dialog: null, cameFrom: null, filters: filter === undefined ? s.filters : { ...s.filters, [hash]: filter } }));
  show(hash);
}
/** Where a title is kept. */
function shelfOf(item: MediaItem): Route {
  const active = item.status === "active";
  const done = item.status === "finished" || item.status === "dropped";
  if (isGame(item)) return { section: "play", tab: active ? "playing" : done ? "finished" : "backlog" };
  if (isBook(item) || isManga(item)) return { section: "read", tab: active ? "reading" : done ? "done" : "want" };
  const category = categoryOf(item);
  return { section: "watch", tab: category === "movies" || category === "anime" || category === "tv" ? category : "next" };
}
/** Goes to a title in its list, with no filter in the way. */
export function showItem(item: MediaItem): void {
  const route = shelfOf(item);
  const { route: here, whole, side } = useUi.getState();
  if (side || !whole || here.section !== route.section) go(route);
  set((s) => {
    const stayPremieres = s.filters["watch-movies"] === "premieres" && item.kind === "movie" && item.status === "queued";
    return {
      dialog: null,
      find: null,
      arrived: item.id,
      filters: {
        ...(s.filters["audiobook-side"] && { "audiobook-side": s.filters["audiobook-side"] }),
        "watch-next": isCourse(item) ? "courses" : "shows",
        courses: item.status,
        "watch-movies": stayPremieres ? "premieres" : item.status === "dropped" ? "dropped" : item.status === "queued" ? "watchlist" : "",
      },
    };
  });
}
export const hasArrived = (): void => set({ arrived: null });
export function openSide(side: SidePage): void {
  set({ side, dialog: null, cameFrom: null });
  show(side);
}
export const goSection = (section: Section, tab?: string): void => {
  const route = makeRoute(section, tab);
  if (!route) return;
  if (tab) return go(route);
  set({ route, whole: true, side: null, dialog: null, cameFrom: null });
  show(section);
};

export const setFilter = (key: string, value: string): void => set((s) => ({ filters: { ...s.filters, [key]: value } }));
export const setYear = (year: number): void => set({ year });
export const setArchive = (patch: Partial<ArchiveFilter>): void => set((s) => ({ archive: { ...s.archive, ...patch } }));
export const setArchiveView = (archiveView: "list" | "grid"): void => set({ archiveView });
/** Where every number in Stats leads: the archive of that year, narrowed to what the number counts. */
export function openArchive(filter: Partial<ArchiveFilter>): void {
  set({ archive: { ...ALL, ...filter } });
  follow({ section: "year", tab: "archive" });
}

export const setFind = (find: string | null): void => set({ find });

export const openDialog = (dialog: Dialog): void => set({ dialog });
export const closeDialog = (): void => set({ dialog: null });
export const openItem = (id: string): void => openDialog({ type: "item", id });

/** A search belongs to the page it was made on. */
useUi.subscribe((now, before) => {
  if (now.find !== null && (now.side !== before.side || addressOf(now.route, now.whole) !== addressOf(before.route, before.whole))) set({ find: null });
});

/** Only the plan looks ahead. Anywhere else a year to come is an empty page. */
useUi.subscribe((now, before) => {
  const current = yearOf(today());
  if (before.route.tab === "plan" && now.route.tab !== "plan" && now.year > current) set({ year: current });
});

export function connectHash(): () => void {
  const read = (): void => {
    const { hash } = window.location;
    if (hash.startsWith(SWITCH_LINK)) {
      // Scanned from the console. Leaves the address clean, so going back does not bring it in again.
      history.replaceState(null, "", "#play-playing");
      set({ route: { section: "play", tab: "playing" }, whole: false, side: null, dialog: { type: "nx", code: hash } });
      return;
    }
    const now = useUi.getState();
    const side = sideFromHash(hash);
    if (side) {
      if (side !== now.side) set({ side, dialog: null });
      return;
    }
    const to = fromHash(hash);
    // The browser can report a change late. If it is where we already are, leave what is open alone.
    if (to && (now.side || addressOf(to.route, to.whole) !== addressOf(now.route, now.whole))) {
      const from = now.cameFrom;
      // The browser's own Back.
      const isBack = from !== null && addressOf(from.route, from.whole) === addressOf(to.route, to.whole);
      set({ ...to, side: null, dialog: null, cameFrom: isBack ? from.before : null });
      if (isBack) comeBackTo(from.y);
    }
  };
  read();
  window.addEventListener("hashchange", read);
  return () => window.removeEventListener("hashchange", read);
}
