import { PGlite } from "@electric-sql/pglite";
import type { Pool } from "pg";
import { vi } from "vitest";
import { forgetAccounts } from "@/server/accounts";
import { useDatabase } from "@/server/db";
import { migrate } from "../../scripts/migrations";

/** A real Postgres in memory, with the real migrations, answering the way the `pg` package does. */
export async function openDatabase(): Promise<PGlite> {
  const db = new PGlite();
  const query = async (statement: string | { text: string; values?: unknown[] }, given?: unknown[]) => {
    const { text, values } = typeof statement === "string" ? { text: statement, values: given } : statement;
    const { rows, affectedRows } = await db.query(text, values);
    return { rows, rowCount: affectedRows || rows.length, command: text.trim().split(/\s/)[0]!.toUpperCase() };
  };
  await migrate(async (sql, values) => (values ? (await db.query<Record<string, unknown>>(sql, values)).rows : ((await db.exec(sql)).at(-1)?.rows ?? [])));
  useDatabase({ query, connect: async () => ({ query, release: () => undefined }) } as unknown as Pool);
  return db;
}

export const SITE = "http://shelf.test";
export function turnAccountsOn(allowed: string): void {
  for (const [name, value] of Object.entries({ DATABASE_URL: "postgres://test", GOOGLE_CLIENT_ID: "shelf-id", GOOGLE_CLIENT_SECRET: "g", ADMIN_EMAILS: allowed, CRON_SECRET: "s3cret", SITE_URL: SITE })) vi.stubEnv(name, value);
  forgetAccounts();
}
