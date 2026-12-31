import type { ReaderReport } from "@/domain/reader";
import type { Library } from "@/domain/types";
import { callApi } from "../http";
import { pageSchema, reportsSchema, snapshotSchema, versionSchema } from "./diaryApi";
import type { Remote } from "./remote";
import { diffRows, emptyRows, fromRows, TABLES, toRows, type Row, type Rows, type Table, type TableChange } from "./rows";

/** Vercel takes 4.5 MB at most in one request. */
const MOST_CHARS = 1_500_000;

const send = <T extends Parameters<typeof callApi>[1]>(path: string, schema: T, body: unknown) =>
  callApi(path, schema, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

/** Cuts the changes into requests small enough to send, in the order they have to go: parents first, then what is gone. */
function parcels(changes: TableChange[]): TableChange[][] {
  const all: TableChange[][] = [];
  let size = Infinity;
  const add = (table: Table, kind: "upserts" | "deletes", entry: Row | string): void => {
    const length = JSON.stringify(entry).length;
    if (size + length > MOST_CHARS) {
      all.push([]);
      size = 0;
    }
    size += length;
    const parcel = all.at(-1)!;
    let change = parcel.find((c) => c.table === table);
    if (!change) parcel.push((change = { table, upserts: [], deletes: [] }));
    (change[kind] as unknown[]).push(entry);
  };
  for (const { table, upserts } of changes) for (const row of upserts) add(table, "upserts", row);
  if (changes.some((c) => c.deletes.length)) size = Infinity;
  // The last table here is the first the server empties, so children go before their parents in one parcel and across them.
  for (const { table, deletes } of [...changes].reverse()) for (const id of deletes) add(table, "deletes", id);
  return all.map((parcel) => parcel.sort((a, b) => TABLES.indexOf(a.table) - TABLES.indexOf(b.table)));
}

/** The diary in your account, through shelf's own server. */
export function cloudRemote(): Remote {
  let held: { version: string; library: Library | null } | null = null;
  const versionNow = async (): Promise<string> => (await callApi("/api/diary", versionSchema)).version;

  const readTable = async (table: Table, initial: Row[] = []): Promise<Row[]> => {
    const rows = [...initial];
    for (;;) {
      const page = await callApi(`/api/diary?${new URLSearchParams({ table, after: rows.at(-1)?.id ?? "" })}`, pageSchema);
      rows.push(...page.rows);
      if (!page.more) return rows;
    }
  };
  const toLibrary = (rows: Rows): Library | null => (rows.user_settings.length || rows.media_items.length ? fromRows(rows) : null);

  return {
    async pull() {
      if (held && held.version !== "" && (await versionNow()) === held.version) return held.library;
      for (let tries = 0; ; tries++) {
        const snap = await callApi("/api/diary?all=1", snapshotSchema);
        if (!snap.more.length) {
          held = { version: snap.version, library: toLibrary(snap.rows) };
          return held.library;
        }
        await Promise.all(snap.more.map(async (table) => void (snap.rows[table] = await readTable(table, snap.rows[table]))));
        const after = await versionNow();
        // Another device saved in the middle: the pages may not belong together, so read them again.
        if (after === snap.version || tries === 3) {
          held = { version: after === snap.version ? snap.version : "", library: toLibrary(snap.rows) };
          return held.library;
        }
      }
    },
    async push(before, after) {
      const changes = diffRows(before ? toRows(before) : emptyRows(), toRows(after));
      let last = held?.version;
      for (const changesNow of parcels(changes)) {
        const { version } = await send("/api/diary", versionSchema, { changes: changesNow });
        // Nobody else saved since, if the numbers follow each other.
        last = last !== undefined && last !== "" && BigInt(version) === BigInt(last) + 1n ? version : "";
      }
      if (changes.length) held = last ? { version: last, library: after } : null;
    },
    async reports(seen) {
      const known = new Map(seen);
      const all: ReaderReport[] = [];
      for (;;) {
        const { reports, more } = await send("/api/diary/reports", reportsSchema, { seen: Object.fromEntries(known) });
        all.push(...reports);
        for (const r of reports) known.set(r.bookId, r.stamp);
        if (!more || !reports.length) return all;
      }
    },
  };
}
