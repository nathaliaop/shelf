import { z } from "zod";
import { defaultSettings } from "@/domain/factory";
import {
  checklistEntrySchema,
  achievementSchema,
  episodeSchema,
  highlightSchema,
  mediaItemSchema,
  planItemSchema,
  runSchema,
  settingsSchema,
} from "@/domain/schema";
import type { Library } from "@/domain/types";

/** Parents first: rows are written in this order. */
export const TABLES = [
  "media_items",
  "media_runs",
  "episode_progress",
  "game_achievements",
  "media_checklist_items",
  "highlights",
  "year_plan_items",
  "user_settings",
] as const;
export type Table = (typeof TABLES)[number];
export type Row = { id: string } & Record<string, unknown>;
export type Rows = Record<Table, Row[]>;

export const emptyRows = (): Rows => ({
  media_items: [],
  media_runs: [],
  episode_progress: [],
  game_achievements: [],
  media_checklist_items: [],
  highlights: [],
  year_plan_items: [],
  user_settings: [],
});

/** Library -> database rows. `user_id` is added by the remote. */
export function toRows(library: Library): Rows {
  const rows = emptyRows();
  for (const i of library.items) {
    rows.media_items.push({
      id: i.id,
      kind: i.kind,
      title: i.title,
      subtitle: i.subtitle,
      creator: i.creator,
      cover_url: i.coverUrl,
      external_source: i.source,
      external_id: i.externalId,
      format: i.format,
      platform: i.platform,
      provider: i.provider,
      status: i.status,
      is_favorite: i.favorite,
      missables_notes: i.missables,
      completed_at: i.completedAt,
      metadata_json: {
        knows: i.knows,
        year: i.year,
        art: i.art,
        country: i.country,
        unknown: i.unknown,
        totalUnits: i.totalUnits,
        totalVolumes: i.totalVolumes,
        currentVolume: i.currentVolume,
        releaseDate: i.releaseDate,
        audioMins: i.audioMins,
        deckMins: i.deckMins,
        alsoOn: i.alsoOn,
        alsoIn: i.alsoIn,
        edition: i.edition,
        deck: i.deck,
        dlcs: i.dlcs,
        goal100: i.goal100,
        pinned: i.pinned,
        later: i.later,
        endless: i.endless,
        withWhom: i.withWhom,
        episodeWith: i.episodeWith,
        minsPerUnit: i.minsPerUnit,
        episodes: i.episodes,
        lessonTitles: i.lessonTitles,
        modules: i.modules,
        achievementTotals: i.achievementTotals,
        reader: i.reader,
        removedQuotes: i.removedQuotes,
      },
      created_at: i.createdAt,
      updated_at: i.updatedAt,
    });
    for (const r of i.runs) {
      rows.media_runs.push({
        id: r.id,
        media_item_id: i.id,
        run_number: r.number,
        started_at: r.startedAt,
        finished_at: r.finishedAt,
        progress_value: r.progress,
        progress_percent: r.percent,
        last_played_at: r.lastAt,
        time_spent_mins: r.timeMins,
        watch_location: r.location,
        theater_note: r.venue,
        watched_with: r.watchedWith,
        notes: r.notes,
        edition: r.edition,
      });
      r.watched.forEach((w, position) => {
        rows.episode_progress.push({ id: `${r.id}:${w.episodeId}`, media_run_id: r.id, episode_id: w.episodeId, watched_at: w.at, sort_order: position });
      });
    }
    i.achievements.forEach((a, position) => {
      rows.game_achievements.push({
        id: `${i.id}:${a.id}`,
        media_item_id: i.id,
        api_name: a.id,
        display_name: a.name,
        description: a.description,
        icon_url: a.iconUrl,
        global_percent: a.rarity,
        is_unlocked: a.unlocked,
        unlocked_at: a.unlockedAt,
        sort_order: position,
      });
    });
    i.checklist.forEach((c, position) => {
      rows.media_checklist_items.push({ id: `${i.id}:${c.id}`, media_item_id: i.id, entry_id: c.id, label: c.label, is_done: c.done, sort_order: position });
    });
    i.highlights.forEach((h, position) => {
      rows.highlights.push({
        id: `${i.id}:${h.id}`,
        media_item_id: i.id,
        entry_id: h.id,
        quote: h.text,
        note: h.note,
        chapter: h.chapter,
        page: h.page,
        highlighted_at: h.at,
        kind: h.kind,
        is_starred: h.starred,
        is_synced: h.synced,
        is_edited: h.edited,
        is_done: h.done,
        sort_order: position,
      });
    });
  }
  for (const p of library.plan) {
    rows.year_plan_items.push({
      id: p.id,
      media_item_id: p.itemId,
      year: p.year,
      quarter: p.quarter,
      rolled_from_year: p.rolledFrom,
      updated_at: p.updatedAt,
    });
  }
  const s = library.settings;
  rows.user_settings.push({
    id: "settings",
    theme_default: s.theme,
    language: s.language,
    home_country: s.homeCountry,
    weekly_backup: s.weeklyBackup,
    steam_id: s.steamId,
    reader_key_hash: s.readerKey,
    last_steam_sync_at: s.lastSteamSync,
    last_nx_import_at: s.lastNxImport,
    tombstones: library.tombstones,
    updated_at: s.updatedAt,
  });
  return rows;
}

const stamp = z.string().transform((v) => new Date(v).toISOString());
const metadataSchema = mediaItemSchema.pick({
  knows: true,
  year: true,
  art: true,
  country: true,
  unknown: true,
  totalUnits: true,
  totalVolumes: true,
  currentVolume: true,
  releaseDate: true,
  audioMins: true,
  deckMins: true,
  alsoOn: true,
  alsoIn: true,
  edition: true,
  deck: true,
  dlcs: true,
  goal100: true,
  pinned: true,
  later: true,
  endless: true,
  withWhom: true,
  episodeWith: true,
  minsPerUnit: true,
  lessonTitles: true,
  modules: true,
  achievementTotals: true,
  reader: true,
  removedQuotes: true,
}).extend({ episodes: z.array(episodeSchema) });

function group(rows: Row[], key: string): Map<string, Row[]> {
  const groups = new Map<string, Row[]>();
  for (const row of rows) groups.set(String(row[key]), [...(groups.get(String(row[key])) ?? []), row]);
  return groups;
}
const inOrder = (rows: Row[] | undefined): Row[] => [...(rows ?? [])].sort((a, b) => Number(a["sort_order"]) - Number(b["sort_order"]));

/** Database rows -> library. Everything is checked on the way in. */
export function fromRows(rows: Rows): Library {
  const runs = group(rows.media_runs, "media_item_id");
  const watched = group(rows.episode_progress, "media_run_id");
  const achievements = group(rows.game_achievements, "media_item_id");
  const checklist = group(rows.media_checklist_items, "media_item_id");
  const highlights = group(rows.highlights, "media_item_id");
  const settings = rows.user_settings[0];
  return {
    version: 1,
    items: rows.media_items.map((i) =>
      mediaItemSchema.parse({
        ...metadataSchema.parse(i["metadata_json"]),
        id: i.id,
        kind: i["kind"],
        title: i["title"],
        subtitle: i["subtitle"],
        creator: i["creator"],
        coverUrl: i["cover_url"],
        source: i["external_source"],
        externalId: i["external_id"],
        format: i["format"],
        platform: i["platform"],
        provider: i["provider"],
        status: i["status"],
        favorite: i["is_favorite"],
        missables: i["missables_notes"],
        completedAt: i["completed_at"],
        createdAt: stamp.parse(i["created_at"]),
        updatedAt: stamp.parse(i["updated_at"]),
        runs: (runs.get(i.id) ?? [])
          .sort((a, b) => Number(a["run_number"]) - Number(b["run_number"]))
          .map((r) =>
            runSchema.parse({
              id: r.id,
              number: r["run_number"],
              startedAt: r["started_at"],
              finishedAt: r["finished_at"],
              progress: r["progress_value"],
              percent: r["progress_percent"],
              lastAt: r["last_played_at"],
              timeMins: r["time_spent_mins"],
              location: r["watch_location"],
              venue: r["theater_note"],
              watchedWith: r["watched_with"],
              notes: r["notes"],
              edition: r["edition"],
              watched: inOrder(watched.get(r.id)).map((w) => ({ episodeId: w["episode_id"], at: w["watched_at"] })),
            }),
          ),
        achievements: inOrder(achievements.get(i.id)).map((a) =>
          achievementSchema.parse({
            id: a["api_name"],
            name: a["display_name"],
            description: a["description"],
            iconUrl: a["icon_url"],
            rarity: a["global_percent"],
            unlocked: a["is_unlocked"],
            unlockedAt: a["unlocked_at"],
          }),
        ),
        checklist: inOrder(checklist.get(i.id)).map((c) => checklistEntrySchema.parse({ id: c["entry_id"], label: c["label"], done: c["is_done"] })),
        highlights: inOrder(highlights.get(i.id)).map((h) =>
          highlightSchema.parse({
            id: h["entry_id"],
            text: h["quote"],
            note: h["note"],
            chapter: h["chapter"],
            page: h["page"],
            at: h["highlighted_at"],
            kind: h["kind"],
            starred: h["is_starred"],
            synced: h["is_synced"],
            edited: h["is_edited"],
            done: h["is_done"],
          }),
        ),
      }),
    ),
    plan: rows.year_plan_items.map((p) =>
      planItemSchema.parse({
        id: p.id,
        itemId: p["media_item_id"],
        year: p["year"],
        quarter: p["quarter"],
        rolledFrom: p["rolled_from_year"],
        updatedAt: stamp.parse(p["updated_at"]),
      }),
    ),
    settings: settings
      ? settingsSchema.parse({
          theme: settings["theme_default"],
          language: settings["language"],
          homeCountry: settings["home_country"],
          weeklyBackup: settings["weekly_backup"],
          steamId: settings["steam_id"],
          readerKey: settings["reader_key_hash"],
          lastSteamSync: settings["last_steam_sync_at"],
          lastNxImport: settings["last_nx_import_at"],
          updatedAt: stamp.parse(settings["updated_at"]),
        })
      : defaultSettings(),
    tombstones: settings ? z.record(z.string(), z.string()).parse(settings["tombstones"]) : {},
  };
}

export interface TableChange {
  table: Table;
  upserts: Row[];
  deletes: string[];
}

/** The smallest set of writes that turns `before` into `after`. */
export function diffRows(before: Rows, after: Rows): TableChange[] {
  return TABLES.map((table) => {
    const old = new Map(before[table].map((r) => [r.id, JSON.stringify(r)]));
    const ids = new Set(after[table].map((r) => r.id));
    return {
      table,
      upserts: after[table].filter((r) => old.get(r.id) !== JSON.stringify(r)),
      deletes: before[table].filter((r) => !ids.has(r.id)).map((r) => r.id),
    };
  }).filter((c) => c.upserts.length > 0 || c.deletes.length > 0);
}
