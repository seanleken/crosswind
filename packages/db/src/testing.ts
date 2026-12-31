import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { Database } from "./client.ts";
import { migrationsFolder } from "./migrate.ts";
import * as schema from "./schema.ts";

// Tests elsewhere take these from here, so they match the copy of Drizzle that made the tables.
export { eq, getTableColumns, sql } from "drizzle-orm";

export interface TestDb {
  db: Database;
  close: () => Promise<void>;
}

/** A new in-memory database with every migration applied. Nothing to start, nothing shared. */
export async function createTestDb(): Promise<TestDb> {
  const client = new PGlite();
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder });
  return { db, close: () => client.close() };
}
