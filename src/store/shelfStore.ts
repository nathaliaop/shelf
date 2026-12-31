import { create } from "zustand";
import { placeSample, sampleLibrary } from "@/data/sample";
import { today } from "@/domain/dates";
import { emptyLibrary } from "@/domain/factory";
import { mergeLibraries } from "@/domain/merge";
import { pacesOf, setPaces } from "@/domain/pace";
import type { ItemEdit } from "@/domain/mutations";
import { LEARNT } from "@/domain/schema";
import { gravesOf } from "@/domain/graves";
import { makePlanItem, rollOver, type RollChoice } from "@/domain/plan";
import type { Library, MediaItem, PlanItem, Settings } from "@/domain/types";
import { locale, t, type Locale } from "@/i18n";
import { translateSample } from "@/data/samplePt";
import { loadSaved, onOtherTab, writeLast, writeSaved } from "./persistence";
import { notify } from "./toastStore";

interface ShelfState {
  library: Library;
  /** Showing the sample shelf. */
  demo: boolean;
  welcomed: boolean;
  ready: boolean;
}

export const useShelf = create<ShelfState>()(() => ({ library: emptyLibrary(), demo: false, welcomed: false, ready: false }));

/** Your reading pace follows the shelf, before any screen draws an estimate from it. */
useShelf.subscribe(({ library }, before) => {
  if (library.items !== before.library.items) setPaces(pacesOf(library.items));
});

const get = (): Library => useShelf.getState().library;
const put = (library: Library): void => useShelf.setState({ library });

/** Always later than the previous stamp, even for two edits in the same millisecond. */
const stampAfter = (previous?: string): string => new Date(Math.max(Date.now(), previous ? Date.parse(previous) + 1 : 0)).toISOString();

/* ---------- titles ---------- */

export function editItem(id: string, edit: ItemEdit): void {
  const library = get();
  const item = library.items.find((i) => i.id === id);
  if (!item) return;
  const edited = edit(item);
  if (edited === item) return;
  put({ ...library, items: library.items.map((i) => (i.id === id ? { ...edited, knows: LEARNT.length, updatedAt: stampAfter(item.updatedAt) } : i)) });
}

/** Adds new titles and replaces known ones, in a single step. */
export function putItems(items: MediaItem[]): void {
  const library = get();
  const incoming = new Map(items.map((i) => [i.id, i]));
  const kept = library.items.map((old) => {
    const next = incoming.get(old.id);
    incoming.delete(old.id);
    return next ? { ...next, knows: LEARNT.length, updatedAt: stampAfter(old.updatedAt) } : old;
  });
  put({ ...library, items: [...kept, ...incoming.values()] });
}

export function removeItem(id: string): void {
  const library = get();
  const item = library.items.find((i) => i.id === id);
  if (!item) return;
  const gone = [...gravesOf(item), ...library.plan.filter((p) => p.itemId === id).map((p) => p.id)];
  const at = stampAfter(item.updatedAt);
  put({
    ...library,
    items: library.items.filter((i) => i.id !== id),
    plan: library.plan.filter((p) => p.itemId !== id),
    tombstones: { ...library.tombstones, ...Object.fromEntries(gone.map((x) => [x, at])) },
  });
}

/** Remembers what was offered and not wanted, as if it had been here and was deleted. */
export function leaveOut(ids: string[]): void {
  const library = get();
  const at = stampAfter();
  if (ids.length) put({ ...library, tombstones: { ...library.tombstones, ...Object.fromEntries(ids.map((id) => [id, at])) } });
}

/* ---------- plan ---------- */

export function addPlan(plan: PlanItem): void {
  const library = get();
  if (library.plan.some((p) => p.itemId === plan.itemId && p.year === plan.year)) {
    notify(t().plan.already(plan.year));
    return;
  }
  put({ ...library, plan: [...library.plan, plan] });
}

/** Moves a title to another quarter, of this year or the next, or off the plan. Other years it was planned for stay. */
export function movePlan(itemId: string, from: PlanItem | undefined, to: Pick<PlanItem, "year" | "quarter"> | null): void {
  const library = get();
  const gone = library.plan.filter((p) => p.id === from?.id || (p.itemId === itemId && p.year === to?.year));
  const at = stampAfter();
  put({
    ...library,
    plan: [...library.plan.filter((p) => !gone.includes(p)), ...(to ? [makePlanItem(itemId, to.year, to.quarter, from?.rolledFrom ?? null)] : [])],
    tombstones: { ...library.tombstones, ...Object.fromEntries(gone.map((p) => [p.id, at])) },
  });
}

export function setGoal100(id: string, goal100: boolean): void {
  editItem(id, (i) => ({ ...i, goal100 }));
}

export const rollYear = (year: number, choices: Record<string, RollChoice>): void => put(rollOver(get(), year, choices));

/* ---------- settings and whole-library changes ---------- */

export function editSettings(patch: Partial<Omit<Settings, "updatedAt">>): void {
  const { library, demo, welcomed } = useShelf.getState();
  const { updatedAt } = library.settings;
  // Choices made before there is a diary do not count as newer than the ones an account already has.
  put({ ...library, settings: { ...library.settings, ...patch, updatedAt: demo || !welcomed ? updatedAt : stampAfter(updatedAt) } });
}

export const absorb = (remote: Library): void => put(mergeLibraries(get(), remote));

/** Empties the diary here and everywhere it syncs. */
export function eraseDiary(): void {
  const library = get();
  const at = stampAfter();
  const dead = Object.fromEntries([...library.items.flatMap(gravesOf), ...library.plan.map((p) => p.id)].map((id) => [id, at]));
  put({ ...library, items: [], plan: [], tombstones: { ...library.tombstones, ...dead } });
}

/** Opens a blank diary. Keeps the settings. */
export function startBlank(): void {
  useShelf.setState({ library: { ...emptyLibrary(), settings: get().settings }, demo: false, welcomed: true });
}
export function startDemo(): void {
  useShelf.setState({ library: { ...translateSample(sampleLibrary(today()), locale()), settings: get().settings }, demo: true, welcomed: true });
}
/** The sample's own notes follow the language on screen. Your diary is never touched. */
export function speakSample(language: Locale): void {
  const { demo, library } = useShelf.getState();
  if (demo) put(translateSample(library, language));
}
export function loadBackup(library: Library): void {
  useShelf.setState((s) => {
    // Asking for a backup outranks any earlier delete, so what was erased since then comes back.
    const revive = <T extends { id: string; updatedAt: string }>(list: T[]): T[] =>
      list.map((x) => (s.library.tombstones[x.id] ? { ...x, updatedAt: stampAfter(s.library.tombstones[x.id]) } : x));
    const backup = { ...library, items: revive(library.items), plan: revive(library.plan) };
    return { library: s.demo ? library : mergeLibraries(s.library, backup), demo: false, welcomed: true };
  });
}

/** Loads what this device has and keeps it saved from then on. Returns the clean-up. */
export function connectStorage(openDemo: boolean): () => void {
  let stop: (() => void) | undefined;
  let cancelled = false;
  void loadSaved().then(({ saved, toMove }) => {
    if (cancelled) return;
    if (saved) useShelf.setState({ ...saved, library: saved.demo ? placeSample(saved.library, today()) : saved.library });
    else if (openDemo) startDemo();
    stop = keepSaved(toMove);
    useShelf.setState({ ready: true });
  });
  return () => {
    cancelled = true;
    stop?.();
  };
}

function keepSaved(now: boolean): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let writing = 0;
  let warned = false;
  const current = () => {
    const { library, demo, welcomed } = useShelf.getState();
    return { library, demo, welcomed };
  };
  const save = async (): Promise<void> => {
    clearTimeout(timer);
    timer = undefined;
    writing++;
    const kept = await writeSaved(current());
    writing--;
    if (kept || warned) return;
    warned = true;
    notify(t().settings.cannotSave);
  };
  const flush = (): void => {
    if (!timer && !writing) return;
    clearTimeout(timer);
    timer = undefined;
    writeLast(current());
    // The page may yet come back, from the browser's own memory.
    void save();
  };
  if (now) void save();
  const stopSaving = useShelf.subscribe((state, before) => {
    if (state.library === before.library && state.demo === before.demo && state.welcomed === before.welcomed) return;
    clearTimeout(timer);
    timer = setTimeout(() => void save(), 150);
  });
  const stopListening = onOtherTab((other) => {
    const mine = useShelf.getState();
    // Switching between sample and real shelves replaces everything; otherwise both tabs' edits are kept.
    const library = other.demo === mine.demo ? mergeLibraries(mine.library, other.library) : other.library;
    if (JSON.stringify(library) !== JSON.stringify(mine.library)) useShelf.setState({ library, demo: other.demo, welcomed: other.welcomed });
  });
  window.addEventListener("pagehide", flush);
  return () => {
    flush();
    stopSaving();
    stopListening();
    window.removeEventListener("pagehide", flush);
  };
}
