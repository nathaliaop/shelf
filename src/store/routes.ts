export const SECTIONS = {
  year: ["overview", "plan", "archive", "stats"],
  read: ["reading", "want", "done"],
  watch: ["next", "tv", "movies", "anime"],
  play: ["playing", "complete", "backlog", "finished"],
} as const;

export type Section = keyof typeof SECTIONS;
export type TabOf<S extends Section> = (typeof SECTIONS)[S][number];
export type Route = { [S in Section]: { section: S; tab: TabOf<S> } }[Section];

export const HOME: Route = { section: "year", tab: "overview" };
export const SECTION_NAMES = Object.keys(SECTIONS) as Section[];
export type Tab = TabOf<Section>;
export const tabsOf = (section: Section): readonly Tab[] => SECTIONS[section];

/** Plain names such as `#read-done`: the only kind of hash every host passes through. */
export const toHash = (route: Route): string => `${route.section}-${route.tab}`;

/** `#read` is the whole section: one page where there is room, its first tab where there is not. */
export const addressOf = (route: Route, whole: boolean): string => (whole ? route.section : toHash(route));

export function makeRoute(section: string, tab?: string): Route | null {
  if (!Object.hasOwn(SECTIONS, section)) return null;
  const tabs: readonly string[] = tabsOf(section as Section);
  const chosen = tab ?? tabs[0];
  return chosen && tabs.includes(chosen) ? ({ section, tab: chosen } as Route) : null;
}

/** Pages beside the shelves, with the bar still in place. */
export const SIDE_PAGES = ["settings", "about"] as const;
export type SidePage = (typeof SIDE_PAGES)[number];
export const sideFromHash = (hash: string): SidePage | null => SIDE_PAGES.find((page) => hash === `#${page}`) ?? null;

/** What follows this in the address is a code from the Switch app, not a page. */
export const SWITCH_LINK = "#switch=";

export function fromHash(hash: string): { route: Route; whole: boolean } | null {
  const [section = "", tab] = hash.replace(/^#/, "").split("-");
  const route = makeRoute(section, tab);
  return route && { route, whole: tab === undefined };
}
