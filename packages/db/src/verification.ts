import { eq } from "drizzle-orm";
import type { Database } from "./client.ts";
import { verification } from "./schema.ts";

/** Ends a user's unused reset links, trusted devices and half-finished sign-ins. */
export async function revokeVerifications(db: Database, userId: string): Promise<void> {
  await db.delete(verification).where(eq(verification.value, userId));
}
