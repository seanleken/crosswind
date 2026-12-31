import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import type { Database } from "./client.ts";
import * as schema from "./schema.ts";

/** One connection for a command-line tool, closed when the work ends. */
export async function withDb<T>(connectionString: string, work: (db: Database) => Promise<T>): Promise<T> {
  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    return await work(drizzle(client, { schema }));
  } finally {
    await client.end();
  }
}
