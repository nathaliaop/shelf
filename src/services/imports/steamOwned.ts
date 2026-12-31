import { z } from "zod";
import type { KnownDlc } from "@/domain/dlc";

/** Steam's own page of what an account has, DLCs too, which nothing else it offers tells. Only the numbers of the apps are read. */
const page = z.object({ rgOwnedApps: z.array(z.number().int().positive()).min(1) });

/** What you have and no game has shown yet. */
const WAITING = "shelf:steam-owned";
/** What a game showed already, so a newer list does not bring back one you took off. */
const TOLD = "shelf:steam-told";
/** The games whose DLCs were looked for since the list last changed. */
const LOOKED = "shelf:steam-looked";
/** Where the userscript in `public/steam-dlcs.user.js` leaves Steam's page as it came. */
export const LEFT_BY_SCRIPT = "shelf:steam-page";

const kept = (key: string): Set<string> => new Set((localStorage.getItem(key) ?? "").split(",").filter(Boolean));
const keep = (key: string, ids: Set<string>): void => localStorage.setItem(key, [...ids].join(","));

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
export function rememberOwned(ids: string[]): void {
  try {
    const told = kept(TOLD);
    const waiting = kept(WAITING);
    if (ids.some((id) => !told.has(id) && !waiting.has(id))) localStorage.removeItem(LOOKED);
    keep(WAITING, new Set(ids.filter((id) => !told.has(id))));
  } catch {
    // Restricted browser storage.
  }
}

/** Pages from before shelf kept DLCs saved the games without them, so what was told then is told once more. Those a game still has stay as they are. */
const TOLD_AGAIN = "shelf:steam-told-again";
function tellAgain(): void {
  if (localStorage.getItem(TOLD_AGAIN) !== null) return;
  keep(WAITING, new Set([...kept(WAITING), ...kept(TOLD)]));
  localStorage.removeItem(TOLD);
  localStorage.removeItem(LOOKED);
  localStorage.setItem(TOLD_AGAIN, "yes");
}

function readWhatTheScriptLeft(): void {
  tellAgain();
  const text = localStorage.getItem(LEFT_BY_SCRIPT);
  if (text === null) return;
  localStorage.removeItem(LEFT_BY_SCRIPT);
  const ids = parseOwned(text);
  if (ids) rememberOwned(ids);
}

/** Which of these you have. Each is said only once, so one you take off stays off. */
export function takeOwned(known: KnownDlc[]): KnownDlc[] {
  if (!known.length) return [];
  try {
    readWhatTheScriptLeft();
    const waiting = kept(WAITING);
    const mine = known.filter((d) => waiting.has(d.id));
    if (!mine.length) return [];
    const told = kept(TOLD);
    for (const { id } of mine) {
      waiting.delete(id);
      told.add(id);
    }
    keep(WAITING, waiting);
    keep(TOLD, told);
    return mine;
  } catch {
    // The browser keeps nothing here.
    return [];
  }
}

/** Which of these games still have to be asked about. None before there is a list. */
export function notLooked<T extends { id: string }>(games: T[]): T[] {
  try {
    readWhatTheScriptLeft();
    if (!kept(WAITING).size) return [];
    const looked = kept(LOOKED);
    return games.filter((g) => !looked.has(g.id));
  } catch {
    return [];
  }
}
export function markLooked(id: string): void {
  try {
    keep(LOOKED, kept(LOOKED).add(id));
  } catch {
    // Restricted browser storage.
  }
}
