import { z } from "zod";
import { librarySchema } from "@/domain/schema";
import type { Library } from "@/domain/types";
import { t } from "@/i18n";
import { ReadableError } from "@/i18n/errors";

const KEY = "shelf:v1";
const savedSchema = z.object({ library: librarySchema, demo: z.boolean(), welcomed: z.boolean() });
export type Saved = z.infer<typeof savedSchema>;

/** Storage can be missing or refuse to answer (private windows, sandboxed frames). */
const storage = (): Storage | null => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};

export function readSaved(raw = storage()?.getItem(KEY) ?? null): Saved | null {
  if (!raw) return null;
  try {
    return savedSchema.parse(JSON.parse(raw));
  } catch {
    // Never overwrite something we could not read: keep it aside so it can be recovered.
    writeRaw(`${KEY}:unreadable`, raw);
    return null;
  }
}

function writeRaw(key: string, value: string): boolean {
  try {
    storage()?.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export const writeSaved = (saved: Saved): boolean => writeRaw(KEY, JSON.stringify(saved));

/** Another tab saved: hand its copy over. */
export function onOtherTab(listener: (saved: Saved) => void): () => void {
  const handle = (event: StorageEvent): void => {
    if (event.key !== KEY || !event.newValue) return;
    const saved = readSaved(event.newValue);
    if (saved) listener(saved);
  };
  window.addEventListener("storage", handle);
  return () => window.removeEventListener("storage", handle);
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
