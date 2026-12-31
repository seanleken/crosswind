import { applyMigrations } from "@crosswind/db/migrate";
import { assertLocal, databaseName, onServer } from "./local-database.ts";
import { run } from "./run.ts";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is not set. Copy .env.example to .env first.");
}

const url = assertLocal(connectionString);
const name = databaseName(url);
const existing = await onServer(url, "select 1 from pg_database where datname = $1", [name]);
if (existing.rowCount === 0) {
  await onServer(url, `create database "${name}"`);
  console.info(`Created database ${name}.`);
}
await applyMigrations(connectionString);

process.exitCode = await run("pnpm", ["--filter", "@crosswind/web", "dev"], {
  // Only good for this machine. Emails are printed here unless a Resend key is set.
  BETTER_AUTH_SECRET: "for-local-development-only-not-a-secret",
  BETTER_AUTH_URL: "http://localhost:3000",
  ...process.env,
});
