import { create } from "zustand";
import type { Library, MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { errorText } from "@/i18n/errors";
import { today } from "@/domain/dates";
import { readerStamps, takeReports } from "@/domain/reader";
import { findAudioLengths } from "@/services/audiobooks";
import { findDeckReports } from "@/services/deck";
import { findCountries } from "@/services/countries";
import { findNews } from "@/services/news";
import { findSteamNews } from "@/services/steamNews";
import { findCovers } from "@/services/covers";
import { absorb, putItems, startBlank, useShelf } from "@/store/shelfStore";
import type { Remote } from "./remote";

export type SyncState = "off" | "syncing" | "saved" | "error";
export const useSync = create<{ state: SyncState; at: string | null; error: string }>()(() => ({ state: "off", at: null, error: "" }));

const PUSH_DELAY = 1200;
const PULL_EVERY = 30_000;

interface Options {
  /** Whether connecting an empty remote puts the sample shelf away. Sample pages are never sent either way. */
  demo: "discard" | "keep";
}

/** Fills in what other services know. Each looks a title up only once, and what it finds is pushed like any change. */
function lookUp(items: MediaItem[]): void {
  void findCovers(items);
  void findCountries(items);
  void findAudioLengths(items);
  void findDeckReports(items);
  void findNews(items);
  void findSteamNews();
}

/** Keeps the store and a remote in step: pull and merge first, then push every change. */
export function startSync(remote: Remote, options: Options): () => void {
  let known: Library | null = null;
  let pulled = false;
  let lastPull = 0;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let queue: Promise<void> = Promise.resolve();

  const run = (job: () => Promise<void>): void => {
    queue = queue.then(async () => {
      if (stopped) return;
      useSync.setState({ state: "syncing", error: "" });
      try {
        await job();
        if (!stopped) useSync.setState({ state: "saved", at: new Date().toISOString() });
      } catch (error) {
        if (!stopped) useSync.setState({ state: "error", error: errorText(error, t().errors.sync) });
      }
    });
  };

  const push = async (): Promise<void> => {
    const { library, demo } = useShelf.getState();
    if (demo) return;
    lookUp(library.items);
    if (library === known) return;
    await remote.push(known, library);
    known = library;
  };

  const pull = async (): Promise<void> => {
    const theirs = await remote.pull();
    if (stopped) return;
    lastPull = Date.now();
    known = theirs;
    if (!pulled && useShelf.getState().demo && (theirs || options.demo === "discard")) startBlank();
    pulled = true;
    if (useShelf.getState().demo) return;
    const before = useShelf.getState().library;
    const wasEmpty = !before.items.length && !before.plan.length && !Object.keys(before.tombstones).length;
    if (theirs) absorb(theirs);
    if (theirs && wasEmpty && theirs.settings.updatedAt >= before.settings.updatedAt) known = useShelf.getState().library;
    if (!useShelf.getState().welcomed) useShelf.setState({ welcomed: true });
    const reports = (await remote.reports?.(readerStamps(useShelf.getState().library))) ?? [];
    if (stopped) return;
    const news = takeReports(useShelf.getState().library, reports, today());
    if (news.length) putItems(news);
    const unformatted = useShelf.getState().library.items.filter((i) => i.kind.startsWith("book_") && i.format === null).map((i) => ({ ...i, format: "Ebook" as const }));
    if (unformatted.length) putItems(unformatted);
    await push();
  };

  run(pull);
  const unsubscribe = useShelf.subscribe((state, previous) => {
    if (state.library === previous.library) return;
    clearTimeout(timer);
    // A change made before the first answer waits for it, so nothing is written over unseen data.
    timer = setTimeout(() => run(pulled ? push : pull), PUSH_DELAY);
  });
  const refresh = (): void => {
    if (document.visibilityState === "visible" && Date.now() - lastPull > PULL_EVERY) run(pull);
  };
  document.addEventListener("visibilitychange", refresh);
  window.addEventListener("online", refresh);

  return () => {
    stopped = true;
    clearTimeout(timer);
    unsubscribe();
    document.removeEventListener("visibilitychange", refresh);
    window.removeEventListener("online", refresh);
    useSync.setState({ state: "off", at: null, error: "" });
  };
}
