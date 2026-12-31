import { z } from "zod";
import { mergeLibraries } from "@/domain/merge";
import { librarySchema } from "@/domain/schema";
import type { Library } from "@/domain/types";
import { t } from "@/i18n";
import { ReadableError } from "@/i18n/errors";
import { readBig, writeBig } from "./bigStore";

const KEY = "shelf:v1";
const savedSchema = z.object({ library: librarySchema, demo: z.boolean(), welcomed: z.boolean() });
export type Saved = z.infer<typeof savedSchema>;

/** The theme on its own, for the first paint: the diary takes a moment to open. */
const THEME = "shelf:theme";

/** Storage can be missing or refuse to answer (private windows, sandboxed frames). */
const storage = (): Storage | null => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};

function writeSmall(key: string, value: string): boolean {
  try {
    const small = storage();
    small?.setItem(key, value);
    return small !== null;
  } catch {
    return false;
  }
}

function parse(raw: string | null): Saved | null {
  if (!raw) return null;
  try {
    return savedSchema.parse(JSON.parse(raw));
  } catch {
    // Never overwrite something we could not read: keep it aside so it can be recovered.
    const aside = `${KEY}:unreadable`;
    if (!writeSmall(aside, raw)) writeBig(aside, raw).catch(() => undefined);
    return null;
  }
}

/** What is in both places, together. Your own diary is never traded for the sample. */
function together(big: Saved | null, small: Saved | null): Saved | null {
  if (!big || !small) return big ?? small;
  if (big.demo !== small.demo) return big.demo ? small : big;
  return { ...small, library: mergeLibraries(big.library, small.library) };
}

/**
 * The diary lives in IndexedDB. localStorage, where it used to be, holds 5 MB at most, but writes at once: it takes the
 * last changes when the page closes, and everything when there is no IndexedDB. What is found there is taken in and moved.
 */
let bigWorks = true;
/** What is in localStorage and also in the diary on screen, so it can go once that is on disk. */
let takenIn: string | null = null;
let channel: BroadcastChannel | null = null;

export async function loadSaved(): Promise<{ saved: Saved | null; toMove: boolean }> {
  bigWorks = true;
  // If it cannot be read, it is not written over either.
  const big = await readBig(KEY).catch(() => {
    bigWorks = false;
    return null;
  });
  takenIn = storage()?.getItem(KEY) ?? null;
  return { saved: together(parse(big), parse(takenIn)), toMove: takenIn !== null };
}

/** Empties the old place, but only after reading back that the new one has it all. */
async function tidy(raw: string): Promise<void> {
  const small = storage();
  const isTakenIn = (): boolean => takenIn !== null && small?.getItem(KEY) === takenIn;
  if (isTakenIn() && (await readBig(KEY)) === raw && isTakenIn()) small?.removeItem(KEY);
}

function writeSmallDiary(raw: string): boolean {
  if (!writeSmall(KEY, raw)) return false;
  takenIn = raw;
  return true;
}

export async function writeSaved(saved: Saved): Promise<boolean> {
  const raw = JSON.stringify(saved);
  writeSmall(THEME, saved.library.settings.theme);
  if (!bigWorks) return writeSmallDiary(raw);
  try {
    await writeBig(KEY, raw);
  } catch {
    return writeSmallDiary(raw);
  }
  channel?.postMessage("saved");
  await tidy(raw).catch(() => undefined);
  return true;
}

/** The page is closing: nothing slow is sure to finish. */
export function writeLast(saved: Saved): void {
  const raw = JSON.stringify(saved);
  if (!writeSmallDiary(raw) && bigWorks) writeBig(KEY, raw).catch(() => undefined);
}

/** Another tab saved: hand its copy over. */
export function onOtherTab(listener: (saved: Saved) => void): () => void {
  const take = (raw: string | null): void => {
    const saved = parse(raw);
    if (saved) listener(saved);
  };
  const handle = (event: StorageEvent): void => {
    if (event.key !== KEY || !event.newValue) return;
    takenIn = event.newValue;
    take(event.newValue);
  };
  const mine = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("shelf");
  channel = mine;
  if (mine) mine.onmessage = () => void readBig(KEY).then(take, () => undefined);
  window.addEventListener("storage", handle);
  return () => {
    window.removeEventListener("storage", handle);
    mine?.close();
    if (channel === mine) channel = null;
  };
}

export const exportBackup = (library: Library): string => JSON.stringify(library, null, 2);
export function parseBackup(text: string): Library {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new ReadableError(t().settings.notBackup);
  }
  const parsed = librarySchema.safeParse(json);
  if (!parsed.success) throw new ReadableError(t().settings.notBackup);
  return parsed.data;
}
