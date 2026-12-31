import { eq, sql } from "drizzle-orm";
import type { Database } from "./client.ts";
import { appMetadata } from "./schema.ts";

export interface Health {
  /** The value stored in the database by the first migration. */
  value: string;
  /** The database's clock, as an ISO 8601 instant in UTC. */
  checkedAt: string;
}

export async function readHealth(db: Database): Promise<Health> {
  const [row] = await db
    .select({
      value: appMetadata.value,
      checkedAt: sql<string>`to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')`,
    })
    .from(appMetadata)
    .where(eq(appMetadata.key, "health"));
  if (!row) {
    throw new Error("The health row is missing: have the migrations been applied?");
  }
  return row;
}
