import { pgTable, text } from "drizzle-orm/pg-core";

/** Facts about the installation itself. A migration writes the `health` row that the health page reads. */
export const appMetadata = pgTable("app_metadata", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});
