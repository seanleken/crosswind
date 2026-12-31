import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { parseArgs } from "node:util";
import { applyProfile, loadGeneratorData, publishProblems, rankBases, saveDataset, setAirlineStatus } from "@crosswind/db";
import { withDb } from "@crosswind/db/connect";
import { generateRoster, SENIORITIES } from "@crosswind/domain";
import { fetchFileSchema } from "./airline/aerodatabox.ts";
import { checkAirline } from "./airline/check.ts";
import { fetchWeek } from "./airline/fetch.ts";
import { prepareImport } from "./airline/import.ts";
import { printRoster } from "./airline/preview.ts";
import { parseProfile } from "@crosswind/db/profile-schema";
import { readAirline, readFamilies, readHolidays, readModels, readProfileAirports } from "./airline/seed-files.ts";
import { targetDatabase } from "./target-database.ts";

const USAGE = `Usage:
  pnpm airline fetch <code> --week <monday> (--profile <file> | --airports KATL,KDTW) [--max-requests n] [--dry-run]
  pnpm airline import <code> <file> [--dry-run] [--production]
  pnpm airline bases <code> [--production]
  pnpm airline apply <file> [--dry-run] [--production]
  pnpm airline preview <code> --family <id> --base <code> [--seniority junior|mid|senior] [--seed n] [--production]
  pnpm airline check <code> [--production]
  pnpm airline publish <code> [--dry-run] [--production]
  pnpm airline unpublish <code> [--dry-run] [--production]`;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    week: { type: "string" },
    profile: { type: "string" },
    airports: { type: "string" },
    family: { type: "string" },
    base: { type: "string" },
    seniority: { type: "string", default: "mid" },
    seed: { type: "string", default: "1" },
    "max-requests": { type: "string" },
    "dry-run": { type: "boolean", default: false },
    production: { type: "boolean", default: false },
  },
});
const [command, code, path] = positionals;

async function fetchCommand(icao: string): Promise<void> {
  const airline = readAirline(icao);
  const airports = values.airports?.split(",") ?? (values.profile ? readProfileAirports(values.profile) : []);
  if (!values.week || airports.length === 0) throw new Error(USAGE);
  const maxRequests = values["max-requests"] === undefined ? undefined : Number(values["max-requests"]);
  if (maxRequests !== undefined && !(Number.isInteger(maxRequests) && maxRequests > 0)) throw new Error(USAGE);

  const requests = Math.min(airports.length * 14, maxRequests ?? Infinity);
  if (values["dry-run"]) {
    console.info(`Dry run: up to ${String(requests)} requests for ${airports.join(", ")}.`);
    return;
  }
  const apiKey = process.env.AERODATABOX_API_KEY;
  if (!apiKey) throw new Error("AERODATABOX_API_KEY is not set. Add it to .env.");

  const target = `data/${airline.icao}/${values.week}.json`;
  const previous = existsSync(target)
    ? fetchFileSchema.parse(JSON.parse(readFileSync(target, "utf8")))
    : undefined;
  const result = await fetchWeek({
    airlineIcao: airline.icao,
    weekStart: values.week,
    airports,
    apiKey,
    previous,
    maxRequests,
    onProgress: (w, done, total) => {
      console.info(`${String(done)}/${String(total)}  ${w.airport} ${w.from}`);
    },
  });
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, JSON.stringify(result.file));
  console.info(`Used ${String(result.unitsUsed)} API units. ${String(result.remaining)} requests left. Saved ${target}.`);
  if (result.error) throw result.error;
}

async function importCommand(icao: string, file: string): Promise<void> {
  const prepared = prepareImport(JSON.parse(readFileSync(file, "utf8")), {
    airline: readAirline(icao),
    families: readFamilies(),
    models: readModels(),
    holidays: readHolidays(),
  });
  console.info(prepared.report);
  if (prepared.problems.length > 0) {
    throw new Error(`Nothing was imported.\n${prepared.problems.map((p) => `- ${p}`).join("\n")}`);
  }
  const summary = `${String(prepared.dataset.legs.length)} legs`;
  if (values["dry-run"]) {
    console.info(`Dry run: would import ${summary}.`);
    return;
  }
  const url = await targetDatabase(values.production, `Import ${summary} for ${icao}`);
  await withDb(url, (db) => saveDataset(db, prepared.dataset));
  console.info(`Imported ${summary}.`);
}

async function basesCommand(icao: string): Promise<void> {
  const url = await targetDatabase(values.production, `Read bases for ${icao}`);
  const rows = await withDb(url, (db) => rankBases(db, icao));
  if (rows.length === 0) throw new Error(`No imported schedule for ${icao}.`);
  for (const family of new Set(rows.map((r) => r.familyId))) {
    console.info(`\n${family}`);
    for (const row of rows.filter((r) => r.familyId === family).slice(0, 15)) {
      console.info(`  ${row.iata}  ${String(row.weeklyDepartures).padStart(5)} a week`);
    }
  }
}

async function applyCommand(file: string): Promise<void> {
  const input = parseProfile(JSON.parse(readFileSync(file, "utf8")));
  readAirline(input.airlineIcao);
  const summary = `${input.airlineIcao} ${input.familyId}, ${String(input.bases.length)} bases`;
  if (values["dry-run"]) {
    console.info(`Dry run: the profile is valid. Would apply ${summary}.`);
    return;
  }
  const url = await targetDatabase(values.production, `Apply ${summary}`);
  await withDb(url, (db) => applyProfile(db, input));
  console.info(`Applied ${summary}.`);
}

async function previewCommand(icao: string): Promise<void> {
  const { family: familyId, base: baseCode } = values;
  const seniority = SENIORITIES.find((s) => s === values.seniority);
  const seed = Number(values.seed);
  if (!familyId || !baseCode || !seniority || !Number.isInteger(seed)) throw new Error(USAGE);
  const url = await targetDatabase(values.production, `Preview a roster for ${icao}`);
  const data = await withDb(url, (db) =>
    loadGeneratorData(db, { airlineIcao: icao, familyId, baseCode }, { includeDrafts: true }),
  );
  if (!data) throw new Error(`Nothing to generate from for ${icao} ${familyId} ${baseCode}.`);
  const roster = generateRoster({ ...data, seed, seniority });
  if (!roster) throw new Error("No legal roster found.");
  console.info(`${icao} ${familyId} ${baseCode}, ${seniority}, seed ${String(seed)}\n`);
  console.info(printRoster(roster, data));
}

async function checkCommand(icao: string): Promise<void> {
  const url = await targetDatabase(values.production, `Check rosters for ${icao}`);
  const { rosters, problems } = await withDb(url, (db) => checkAirline(db, icao));
  if (problems.length > 0) throw new Error(checkFailure(icao, problems));
  console.info(`${String(rosters)} rosters for ${icao}, no rule violations.`);
}

function checkFailure(icao: string, problems: string[]): string {
  const shown = problems.slice(0, 20).map((p) => `- ${p}`);
  if (problems.length > shown.length) shown.push(`- and ${String(problems.length - shown.length)} more`);
  return `${icao} failed its roster check.\n${shown.join("\n")}`;
}

async function statusCommand(icao: string, status: "draft" | "live"): Promise<void> {
  const url = await targetDatabase(values.production, `Set ${icao} to ${status}`);
  await withDb(url, async (db) => {
    const problems = status === "live" ? await publishProblems(db, icao) : [];
    if (problems.length > 0) throw new Error(`${icao} cannot be published.\n${problems.map((p) => `- ${p}`).join("\n")}`);
    if (status === "live") {
      const check = await checkAirline(db, icao);
      if (check.problems.length > 0) throw new Error(checkFailure(icao, check.problems));
      console.info(`${String(check.rosters)} rosters checked, no rule violations.`);
    }
    if (values["dry-run"]) {
      console.info(`Dry run: would set ${icao} to ${status}.`);
      return;
    }
    await setAirlineStatus(db, icao, status);
    console.info(`${icao} is now ${status}.`);
  });
}

try {
  if (command === "fetch" && code) await fetchCommand(code);
  else if (command === "import" && code && path) await importCommand(code, path);
  else if (command === "bases" && code) await basesCommand(code);
  else if (command === "apply" && code) await applyCommand(code);
  else if (command === "preview" && code) await previewCommand(code);
  else if (command === "check" && code) await checkCommand(code);
  else if (command === "publish" && code) await statusCommand(code, "live");
  else if (command === "unpublish" && code) await statusCommand(code, "draft");
  else throw new Error(USAGE);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
