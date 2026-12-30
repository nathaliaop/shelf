import { Pool } from "pg";
import { migrate } from "./migrations.ts";

/** Runs before every build on Vercel. A copy of shelf without a database has nothing to do. */
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) console.log("No DATABASE_URL: shelf will keep its diary on the device only.");
else {
  const pool = new Pool({ connectionString: url });
  const client = await pool.connect();
  try {
    const done = await migrate(async (sql, values) => (await client.query(sql, values)).rows);
    console.log(done.length ? `Database updated: ${done.join(", ")}` : "The database is up to date.");
  } finally {
    client.release();
    await pool.end();
  }
}
