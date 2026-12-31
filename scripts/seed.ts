import { parseArgs } from "node:util";
import { seedReference } from "@crosswind/db";
import { withDb } from "@crosswind/db/connect";
import { readAirlines, readFamilies } from "./airline/seed-files.ts";
import { targetDatabase } from "./target-database.ts";

const { values } = parseArgs({
  options: { production: { type: "boolean", default: false }, "dry-run": { type: "boolean", default: false } },
});
const families = readFamilies();
const airlines = readAirlines().map(({ icao, iata, name }) => ({ icao, iata, name }));
const summary = `${String(families.length)} aircraft families and ${String(airlines.length)} airlines`;

if (values["dry-run"]) {
  console.info(`Dry run: would seed ${summary}.`);
} else {
  const url = await targetDatabase(values.production, `Seed ${summary}`);
  await withDb(url, (db) => seedReference(db, { families, airlines }));
  console.info(`Seeded ${summary}.`);
}
