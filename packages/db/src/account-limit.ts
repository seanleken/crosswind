import { inArray, lt, sql } from "drizzle-orm";
import type { Database } from "./client.ts";
import { accountLimit } from "./schema.ts";

/**
 * Adds one attempt under `key` and returns how many there have been in the current window.
 * One statement, so attempts made at the same time are all counted.
 */
export async function countAttempt(db: Database, key: string, windowSeconds: number): Promise<number> {
  const fresh = sql`now() + make_interval(secs => ${windowSeconds})`;
  const over = sql`${accountLimit.expiresAt} <= now()`;
  const [row] = await db
    .insert(accountLimit)
    .values({ key, count: 1, expiresAt: fresh })
    .onConflictDoUpdate({
      target: accountLimit.key,
      set: {
        count: sql`case when ${over} then 1 else ${accountLimit.count} + 1 end`,
        expiresAt: sql`case when ${over} then ${fresh} else ${accountLimit.expiresAt} end`,
      },
    })
    .returning({ count: accountLimit.count });
  if (!row) throw new Error("The attempt was not counted");
  // A new window is a good moment to clear out old ones.
  if (row.count === 1) await db.delete(accountLimit).where(lt(accountLimit.expiresAt, sql`now()`));
  return row.count;
}

/** Forgets the attempts made under these keys. */
export async function clearAttempts(db: Database, keys: string[]): Promise<void> {
  await db.delete(accountLimit).where(inArray(accountLimit.key, keys));
}
