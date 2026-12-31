import { readerReportSchema, type ReaderReport } from "@/domain/reader";
import type { Library } from "@/domain/types";
import type { DiaryPage, DiarySnapshot } from "@/services/sync/diaryApi";
import { emptyRows, fromRows, TABLES, type Row, type Table, type TableChange } from "@/services/sync/rows";
import { query, transaction, type Query } from "./db";
import { HttpError } from "./http";

/** Vercel answers with 4.5 MB at most. */
const MOST_BYTES = 3_000_000;
const MOST_ROWS = 2000;

export async function versionOf(userId: string): Promise<string> {
  const [row] = await query<{ version: string }>("select version::text from diary_versions where user_id = $1", [userId]);
  return row?.version ?? "0";
}

/** The next rows of a table, as many as fit in one answer. */
export async function readPage(userId: string, table: Table, after: string): Promise<DiaryPage> {
  const found = await query<{ entry: Row; fits: boolean }>(
    `select entry, size <= $4 or n = 1 as fits from (
       select id, entry, sum(octet_length(entry::text)) over (order by id) as size, row_number() over (order by id) as n
       from (select id, to_jsonb(t) - 'user_id' as entry from ${table} t where user_id = $1 and id > $2 order by id limit $3) page
     ) sized order by id`,
    [userId, after, MOST_ROWS, MOST_BYTES],
  );
  const rows = found.filter((f) => f.fits).map((f) => f.entry);
  return { rows, more: rows.length < found.length || found.length === MOST_ROWS };
}

/** Everything that fits in one answer, from one consistent moment, with any table that still has more rows. */
export const readSnapshot = (userId: string): Promise<DiarySnapshot> =>
  transaction(async (run) => {
    await run("set transaction isolation level repeatable read read only");
    const [ver] = await run<{ version: string }>("select version::text from diary_versions where user_id = $1", [userId]);
    const rows = emptyRows();
    const more: Table[] = [];
    let left = MOST_BYTES;
    for (const table of TABLES) {
      if (left <= 0) {
        more.push(table);
        continue;
      }
      const found = await run<{ entry: Row; size: number; fits: boolean }>(
        `select entry, size::int, size <= $3 or n = 1 as fits from (
           select id, entry, sum(octet_length(entry::text)) over (order by id) as size, row_number() over (order by id) as n
           from (select id, to_jsonb(t) - 'user_id' as entry from ${table} t where user_id = $1 order by id limit $2) page
         ) sized order by id`,
        [userId, MOST_ROWS, left],
      );
      const kept = found.filter((f) => f.fits);
      rows[table] = kept.map((f) => f.entry);
      left -= kept.at(-1)?.size ?? 0;
      if (kept.length < found.length || found.length === MOST_ROWS) more.push(table);
    }
    return { version: ver?.version ?? "0", rows, more };
  });

export async function readDiary(userId: string): Promise<Library | null> {
  const rows = emptyRows();
  for (const table of TABLES) {
    for (let more = true; more; ) {
      const page = await readPage(userId, table, rows[table].at(-1)?.id ?? "");
      rows[table].push(...page.rows);
      more = page.more;
    }
  }
  return rows.user_settings.length || rows.media_items.length ? fromRows(rows) : null;
}

const columns = new Map<Table, Set<string>>();
async function columnsOf(table: Table, run: Query): Promise<Set<string>> {
  const known = columns.get(table) ?? new Set((await run<{ name: string }>("select column_name as name from information_schema.columns where table_schema = current_schema() and table_name = $1", [table])).map((r) => r.name));
  columns.set(table, known);
  return known;
}

async function upsert(run: Query, userId: string, table: Table, rows: Row[]): Promise<void> {
  const known = await columnsOf(table, run);
  const names = Object.keys(rows[0] ?? {});
  // Names go into the statement itself, so only the table's own are let through, and never the owner.
  if (names.some((name) => !known.has(name) || name === "user_id") || rows.some((r) => Object.keys(r).join() !== names.join())) throw new HttpError(400, "bad_request");
  await run(
    `insert into ${table} (user_id, ${names.join(", ")}) select $1, ${names.join(", ")} from jsonb_populate_recordset(null::${table}, $2::jsonb)
     on conflict (user_id, id) do update set ${names.map((name) => `${name} = excluded.${name}`).join(", ")}`,
    [userId, JSON.stringify(rows)],
  );
}

/** Writes some changes, all or none, and says which version they made. */
export const writeChanges = (userId: string, changes: TableChange[]): Promise<string> =>
  transaction(async (run) => {
    // First, so two devices saving at once wait for each other.
    const [now] = await run<{ version: string }>(
      "insert into diary_versions (user_id, version) values ($1, 1) on conflict (user_id) do update set version = diary_versions.version + 1 returning version::text",
      [userId],
    );
    for (const { table, upserts } of changes) if (upserts.length) await upsert(run, userId, table, upserts);
    // Children first, so a parent never disappears under rows that still point to it.
    for (const { table, deletes } of [...changes].reverse()) if (deletes.length) await run(`delete from ${table} where user_id = $1 and id = any($2)`, [userId, deletes]);
    return now!.version;
  });

/** What the e-reader said since. `seen` holds the stamp already taken in for each book. */
export async function readReports(userId: string, seen: Record<string, string>): Promise<{ reports: ReaderReport[]; more: boolean }> {
  const found = await query<{ report: unknown; fits: boolean }>(
    `select report, size <= $3 or n = 1 as fits from (
       select id, report, sum(octet_length(report::text)) over (order by id) as size, row_number() over (order by id) as n
       from reader_books where user_id = $1 and stamp is distinct from ($2::jsonb ->> id)
     ) sized order by id`,
    [userId, JSON.stringify(seen), MOST_BYTES],
  );
  const reports = found.filter((f) => f.fits).map((f) => readerReportSchema.parse(f.report));
  return { reports, more: reports.length < found.length };
}
