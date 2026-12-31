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
    // Close idle connections quickly, so a suspended function holds none open.
    idleTimeoutMillis: 5_000,
    connectionTimeoutMillis: 10_000,
  });
  // Without a listener, an error on an idle connection would end the process.
  pool.on("error", (error) => {
    console.error("Idle database connection failed:", error.message);
  });
  return drizzle(pool, { schema });
}
