import { createInterface } from "node:readline/promises";
import { assertLocal } from "./local-database.ts";

/** The local database, unless `production` is set and the person types the confirmation. */
export async function targetDatabase(production: boolean, action: string): Promise<string> {
  if (!production) {
    const local = process.env.DATABASE_URL;
    if (!local) throw new Error("DATABASE_URL is not set. Copy .env.example to .env first.");
    assertLocal(local);
    return local;
  }
  const remote = process.env.PRODUCTION_DATABASE_URL;
  if (!remote) throw new Error("PRODUCTION_DATABASE_URL is not set.");
  if (!process.stdin.isTTY) throw new Error("Production needs a typed confirmation in a terminal.");
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  const host = new URL(remote).hostname;
  const answer = await prompt.question(`${action} on PRODUCTION (${host}). Type "production" to go ahead: `);
  prompt.close();
  if (answer.trim() !== "production") throw new Error("Not confirmed. Nothing was changed.");
  return remote;
}
