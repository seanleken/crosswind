import type { Dataset } from "@crosswind/db";
import { parseAeroDataBox } from "./aerodatabox.ts";
import { modelMatcher } from "./models.ts";
import type { HolidayPeriod, SeedAirline, SeedFamily, SeedModels } from "./seed-files.ts";
import type { SourceWeek } from "./source.ts";
import { buildTimetable, findDeadEnds, overlappingHolidays } from "./timetable.ts";

/** One entry per source. Adding a source means adding an adapter here and nothing else. */
const adapters: Record<string, (input: unknown, flightCodes: string[]) => SourceWeek> = {
  aerodatabox: parseAeroDataBox,
};

export interface ImportSeeds {
  airline: SeedAirline;
  families: SeedFamily[];
  models: SeedModels;
  holidays: HolidayPeriod[];
}

export interface PreparedImport {
  dataset: Dataset;
  report: string;
  /** Reasons the import must not be saved. */
  problems: string[];
}

const total = (counts: Record<string, number>) => Object.values(counts).reduce((a, b) => a + b, 0);

function lines(title: string, counts: Record<string, number>): string[] {
  const rows = Object.entries(counts).sort(([a, x], [b, y]) => y - x || (a < b ? -1 : 1));
  return [`${title}: ${String(total(counts))}`, ...rows.map(([k, n]) => `  ${String(n).padStart(6)}  ${k}`)];
}

/** Everything short of writing to the database. */
export function prepareImport(input: unknown, seeds: ImportSeeds): PreparedImport {
  const { source, airlineIcao, airports: hubs } = input as {
    source?: string;
    airlineIcao?: string;
    airports?: string[];
  };
  const adapter = adapters[source ?? ""];
  if (!adapter) throw new Error(`No adapter for source "${String(source)}".`);
  if (airlineIcao !== seeds.airline.icao) {
    throw new Error(`The file is for ${String(airlineIcao)}, not ${seeds.airline.icao}.`);
  }

  const week = adapter(input, seeds.airline.flightCodes);
  const timetable = buildTimetable(week, modelMatcher(seeds.models, seeds.families));
  const { legs } = timetable;

  const used = new Set(legs.flatMap((l) => [l.originIcao, l.destinationIcao]));
  const airports = week.airports.filter((a) => used.has(a.icao));
  const described = new Set(airports.map((a) => a.icao));
  const undescribed = [...used].filter((icao) => !described.has(icao)).sort();

  const problems: string[] = [];
  if (legs.length === 0) problems.push("No legs were found.");
  if (total(timetable.unmapped) > 0) {
    problems.push("Some aircraft models are not in seed/aircraft-models.json. Map or skip each one.");
  }
  if (undescribed.length > 0) {
    problems.push(`No name, codes, location or time zone for: ${undescribed.join(", ")}.`);
  }

  const byType: Record<string, number> = {};
  for (const leg of legs) {
    const key = leg.aircraftTypeIcao ?? `${leg.familyId} (family only)`;
    byType[key] = (byType[key] ?? 0) + 1;
  }
  const routes = new Set(legs.map((l) => `${l.originIcao} ${l.destinationIcao}`));
  const deadEnds = findDeadEnds(legs, hubs ?? []);
  const holidays = overlappingHolidays(week.weekStart, week.weekEnd, seeds.holidays);

  const report = [
    `${seeds.airline.name}, week of ${week.weekStart} to ${week.weekEnd}, from ${week.source}`,
    ...holidays.map((name) => `WARNING: this week overlaps ${name}, so its timetable is unusual.`),
    `Routes: ${String(routes.size)}. Airports: ${String(used.size)}.`,
    ...lines("Legs by aircraft", byType),
    ...lines("Flights skipped by aircraft", timetable.skippedByModel),
    ...lines("Flights dropped", timetable.dropped),
    ...lines("Flights with an unmapped aircraft", timetable.unmapped),
    `Outstations with no way back: ${String(deadEnds.length)}`,
    ...deadEnds.map((d) => `  ${d}`),
  ].join("\n");

  return {
    dataset: {
      airlineIcao: seeds.airline.icao,
      source: week.source,
      licence: week.licence,
      weekStart: week.weekStart,
      weekEnd: week.weekEnd,
      airports,
      legs,
    },
    report,
    problems,
  };
}
