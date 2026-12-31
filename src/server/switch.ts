import { readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { today } from "@/domain/dates";
import { emptyLibrary } from "@/domain/factory";
import { nxRemovedAt } from "@/domain/graves";
import { LEARNT } from "@/domain/schema";
import type { Library, MediaItem } from "@/domain/types";
import { applyNxMatch, matchNxTitles } from "@/services/imports/nx";
import { parseSwitchCode, switchTitles, type SwitchPlay } from "@/services/imports/switchCode";
import { diffRows, toRows } from "@/services/sync/rows";
import { readDiary, writeChanges } from "./diary";
import { HttpError } from "./http";
import { ownerOf } from "./reader";

const bodySchema = z.object({ codes: z.array(z.string().min(1).max(2500)).min(1).max(50) });

const UNKNOWN_SWITCH = /^(?:Switch game|Jogo de Switch) [0-9A-F]{16}$/i;

let cachedNames: Promise<Map<string, string>> | undefined;
function loadSwitchNames(): Promise<Map<string, string>> {
  return (cachedNames ??= readFile(path.join(process.cwd(), "public/switch-games.txt"), "utf8")
    .then((text) => new Map(text.split("\n").map((line) => [line.slice(0, 9), line.slice(9)])))
    .catch((err) => {
      cachedNames = undefined;
      throw err;
    }));
}

const stampAfter = (previous?: string): string => new Date(Math.max(Date.now(), previous ? Date.parse(previous) + 1 : 0)).toISOString();

function putItemsIn(library: Library, items: MediaItem[]): Library {
  const incoming = new Map(items.map((i) => [i.id, i]));
  const kept = library.items.map((old) => {
    const next = incoming.get(old.id);
    incoming.delete(old.id);
    return next ? { ...next, knows: LEARNT.length, updatedAt: stampAfter(old.updatedAt) } : old;
  });
  const now = stampAfter(library.settings.updatedAt);
  return {
    ...library,
    items: [...kept, ...incoming.values()],
    settings: { ...library.settings, lastNxImport: now, updatedAt: now },
  };
}

/** Takes one or more codes straight from the Switch 1 app and updates the owner's diary in the cloud. */
export async function receiveSwitch(request: Request): Promise<{ ok: true; updated: number }> {
  const userId = await ownerOf(request);
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) throw new HttpError(400, "bad_request");

  const byId = new Map<string, SwitchPlay>();
  for (const raw of parsed.data.codes) {
    let plays: SwitchPlay[];
    try {
      plays = parseSwitchCode(raw);
    } catch {
      throw new HttpError(400, "bad_request");
    }
    for (const p of plays) {
      const prev = byId.get(p.id);
      if (!prev || p.mins > prev.mins) byId.set(p.id, p);
    }
  }
  if (!byId.size) return { ok: true, updated: 0 };

  const names = await loadSwitchNames();
  const titles = switchTitles([...byId.values()], names);
  const before = await readDiary(userId);
  const current = before ?? emptyLibrary();
  const matches = matchNxTitles(titles, current).filter((m) => {
    if (m.item === null) {
      const gone = nxRemovedAt(current.tombstones, m.title);
      if (gone && (!m.title.lastPlayed || m.title.lastPlayed <= gone.slice(0, 10))) return false;
      return m.addedMins > 0;
    }
    return m.addedMins > 0 || (UNKNOWN_SWITCH.test(m.item.title) && m.title.name !== m.item.title);
  });
  if (!matches.length) return { ok: true, updated: 0 };

  const date = today();
  const next = putItemsIn(current, matches.map((m) => applyNxMatch(m, date)));
  const changes = diffRows(before ? toRows(before) : { media_items: [], media_runs: [], episode_progress: [], game_achievements: [], media_checklist_items: [], highlights: [], year_plan_items: [], user_settings: [] }, toRows(next));
  if (changes.length) await writeChanges(userId, changes);
  return { ok: true, updated: matches.length };
}
