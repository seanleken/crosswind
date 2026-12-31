import { applyMigrations } from "@crosswind/db/migrate";
import { withDb } from "@crosswind/db/connect";
import { seedMadeUpAirline } from "./airline/fixtures.ts";
import { assertLocal, onServer } from "./local-database.ts";
import { run } from "./run.ts";

// Only the server is taken from this. The database is always a new one, dropped at the end.
const url = assertLocal(process.env.E2E_POSTGRES_URL ?? "postgres://localhost:5432/postgres");
const name = `crosswind_e2e_${String(process.pid)}`;

await onServer(url, `create database "${name}"`);
try {
  url.pathname = `/${name}`;
  await applyMigrations(url.href);
  await withDb(url.href, seedMadeUpAirline);
  process.exitCode = await run(
    "pnpm",
    ["--filter", "@crosswind/web", "exec", "playwright", "test", ...process.argv.slice(2)],
    {
      ...process.env,
      DATABASE_URL: url.href,
      DEBUG_ERROR_TOKEN: "e2e",
      NEXT_PUBLIC_SENTRY_DSN: "",
      SENTRY_AUTH_TOKEN: "",
    },
  );
} finally {
  await onServer(url, `drop database "${name}" with (force)`);
}
