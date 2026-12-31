import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/node-postgres";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import pg from "pg";
import * as schema from "./schema.ts";

/** Any Postgres the app runs on: `pg` in the app, PGlite in tests. */
export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;

export function createDb(connectionString: string): Database {
  const pool = new pg.Pool({
    connectionString,
    max: 5,
    // Short, because attachDatabasePool keeps the function awake for this long after a query.
    idleTimeoutMillis: 5_000,
    connectionTimeoutMillis: 10_000,
  });
  // Without a listener, an error on an idle connection would end the process.
  pool.on("error", (error) => {
    console.error("Idle database connection failed:", error.message);
  });
  // On Vercel, closes idle connections before the function is suspended. Does nothing elsewhere.
  attachDatabasePool(pool);
  return drizzle(pool, { schema });
}
