import { Pool } from "pg";
import { requireKey } from "./http";

type Row = Record<string, unknown>;
export type Query = <T = Row>(sql: string, values?: unknown[]) => Promise<T[]>;

let pool: Pool | undefined;
/** One pool for each running copy of the server. The few connections are shared by everything it answers. */
export const database = (): Pool => (pool ??= new Pool({ connectionString: requireKey("Postgres", "DATABASE_URL"), max: 5, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 10_000 }));
/** Tests bring a database of their own. */
export const useDatabase = (other: Pool | undefined): void => void (pool = other);

export const query: Query = async <T>(sql: string, values?: unknown[]) => (await database().query(sql, values)).rows as T[];

/** All of it happens, or none. */
export async function transaction<T>(work: (query: Query) => Promise<T>): Promise<T> {
  const client = await database().connect();
  try {
    await client.query("begin");
    const result = await work(async <R>(sql: string, values?: unknown[]) => (await client.query(sql, values)).rows as R[]);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
