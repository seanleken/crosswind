import { defineConfig } from "drizzle-kit";

// Used only to generate SQL files. Migrations are applied by `pnpm db:migrate`.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema.ts",
  out: "./migrations",
});
