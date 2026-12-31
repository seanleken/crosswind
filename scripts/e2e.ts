import { applyMigrations } from "@crosswind/db/migrate";
import { withDb } from "@crosswind/db/connect";
import { seedMadeUpAirline } from "./airline/fixtures.ts";
import { assertLocal, onServer } from "./local-database.ts";
import { run } from "./run.ts";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Only the server is taken from this. The database is always a new one, dropped at the end.
const url = assertLocal(process.env.E2E_POSTGRES_URL ?? "postgres://localhost:5432/postgres");
const name = `crosswind_e2e_${String(process.pid)}`;

const outbox = await mkdtemp(join(tmpdir(), "crosswind-e2e-"));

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
      BETTER_AUTH_SECRET: "for-end-to-end-tests-only-not-a-secret",
      BETTER_AUTH_URL: "http://localhost:3100",
      EMAIL_OUTBOX_FILE: join(outbox, "emails.jsonl"),
      NEXT_PUBLIC_SENTRY_DSN: "",
      SENTRY_AUTH_TOKEN: "",
    },
  );
} finally {
  await rm(outbox, { recursive: true });
  await onServer(url, `drop database "${name}" with (force)`);
}
