import { z } from "zod";

const DAY = 24 * 60 * 60 * 1000;
const MOST = 200;
const schema = z.array(z.tuple([z.string(), z.object({ at: z.number(), value: z.unknown() })]));

/** What was looked up, kept in this browser so it is there at once the next time. None of it is yours, so it stays out of the diary. */
export function lasting<T>(name: string, read: (value: unknown) => T | undefined) {
  let all: Map<string, { at: number; value: T }> | null = null;
  const open = (): Map<string, { at: number; value: T }> => {
    if (all) return all;
    all = new Map();
    try {
      const saved = schema.safeParse(JSON.parse(localStorage.getItem(name) ?? "[]"));
      for (const [key, { at, value }] of saved.success ? saved.data : []) {
        const known = read(value);
        if (known !== undefined) all.set(key, { at, value: known });
      }
    } catch {
      // Nothing kept, or no room to keep it.
    }
    return all;
  };
  return {
    get: (key: string): T | undefined => open().get(key)?.value,
    /** Worth asking again: the store may have more by now. */
    isOld: (key: string): boolean => Date.now() - (open().get(key)?.at ?? 0) > DAY,
    set(key: string, value: T): void {
      const kept = open();
      kept.delete(key);
      kept.set(key, { at: Date.now(), value });
      for (const oldest of kept.keys()) {
        if (kept.size <= MOST) break;
        kept.delete(oldest);
      }
      try {
        localStorage.setItem(name, JSON.stringify([...kept]));
      } catch {
        // Without room it lasts until the page is closed.
      }
    },
  };
}
export const asText = (value: unknown): string | undefined => (typeof value === "string" ? value : undefined);
