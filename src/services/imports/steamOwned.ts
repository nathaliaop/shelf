import { z } from "zod";
import type { KnownDlc } from "@/domain/dlc";

/** Steam's own page of what an account has, DLCs too, which nothing else it offers tells. Only the numbers of the apps are read. */
const page = z.object({ rgOwnedApps: z.array(z.number().int().positive()).min(1) });

const KEY = "shelf:steam-owned";
const kept = (): Set<string> => {
  try {
    return new Set((localStorage.getItem(KEY) ?? "").split(",").filter(Boolean));
  } catch {
    return new Set();
  }
};
const keep = (ids: Set<string>): void => localStorage.setItem(KEY, [...ids].join(","));

/** Null for any other file. A browser may save the page as text or with a page around it, so the name and the ends do not matter. */
export function parseOwned(text: string): string[] | null {
  if (!text.includes("rgOwnedApps")) return null;
  try {
    return page.safeParse(JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1))).data?.rgOwnedApps.map(String) ?? null;
  } catch {
    return null;
  }
}

/** Waits on this device until each game is opened, which is when its DLCs are known. */
export const rememberOwned = (ids: string[]): void => keep(new Set(ids));

/** Which of these you have. Each is said only once, so one you take off stays off. */
export function takeOwned(known: KnownDlc[]): KnownDlc[] {
  const ids = kept();
  const mine = known.filter((d) => ids.has(d.id));
  if (!mine.length) return [];
  for (const { id } of mine) ids.delete(id);
  keep(ids);
  return mine;
}
