import { parseArgs } from "node:util";
import { seedReference } from "@crosswind/db";
import { withDb } from "@crosswind/db/connect";
import { readAirlines, readFamilies, readRuleSets } from "./airline/seed-files.ts";
import { targetDatabase } from "./target-database.ts";

const { values } = parseArgs({
  options: { production: { type: "boolean", default: false }, "dry-run": { type: "boolean", default: false } },
});
const families = readFamilies();
const airlines = readAirlines().map(({ icao, iata, name }) => ({ icao, iata, name }));
const ruleSets = readRuleSets().map(({ id, name, limits }) => ({ id, name, limits }));
const summary = `${String(families.length)} aircraft families, ${String(airlines.length)} airlines and ${String(ruleSets.length)} rule sets`;

if (values["dry-run"]) {
  console.info(`Dry run: would seed ${summary}.`);
} else {
  const url = await targetDatabase(values.production, `Seed ${summary}`);
  await withDb(url, (db) => seedReference(db, { families, airlines, ruleSets }));
  console.info(`Seeded ${summary}.`);
}
