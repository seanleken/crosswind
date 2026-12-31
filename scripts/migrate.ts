import { applyMigrations } from "@crosswind/db/migrate";
import { assertLocal } from "./local-database.ts";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is not set.");
}
if (!process.argv.includes("--remote")) {
  assertLocal(connectionString);
}
await applyMigrations(connectionString);
console.info(`Migrations applied to ${new URL(connectionString).hostname}.`);
