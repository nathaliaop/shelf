import { readdir, readFile } from "node:fs/promises";

type Run = (sql: string, values?: unknown[]) => Promise<Record<string, unknown>[]>;
const FOLDER = "db/migrations";
/** Any number, as long as nothing else uses it: two builds at once take turns. */
const LOCK = 7_435_301;

/** Runs the files not run before, in order. Each goes in whole or not at all. */
export async function migrate(run: Run): Promise<string[]> {
  const done: string[] = [];
  await run("select pg_advisory_lock($1)", [LOCK]);
  try {
    await run("create table if not exists shelf_migrations (name text primary key, run_at timestamptz not null default now())");
    const known = new Set((await run("select name from shelf_migrations")).map((r) => r["name"]));
    for (const name of (await readdir(FOLDER)).filter((f) => f.endsWith(".sql")).sort()) {
      if (known.has(name)) continue;
      await run("begin");
      try {
        await run(await readFile(`${FOLDER}/${name}`, "utf8"));
        await run("insert into shelf_migrations (name) values ($1)", [name]);
        await run("commit");
      } catch (error) {
        await run("rollback");
        throw error;
      }
      done.push(name);
    }
  } finally {
    await run("select pg_advisory_unlock($1)", [LOCK]);
  }
  return done;
}
