import { readdirSync, readFileSync } from "node:fs";
import type { RuleSetLimits } from "@crosswind/domain";
import { z } from "zod";
import { profileSchema } from "@crosswind/db/profile-schema";

const airlines = z.object({
  airlines: z.array(
    z.object({
      icao: z.string().regex(/^[A-Z]{3}$/),
      iata: z.string().regex(/^[A-Z0-9]{2}$/),
      name: z.string().min(1),
      flightCodes: z.array(z.string()).min(1),
      source: z.string(),
      confidence: z.enum(["evidenced", "estimated", "assumed"]),
      note: z.string(),
    }),
  ),
});

const families = z.object({
  families: z.array(z.object({ id: z.string(), name: z.string(), types: z.array(z.string()).min(1) })),
});

const models = z.object({
  types: z.record(z.string(), z.string()),
  families: z.record(z.string(), z.string()),
  skip: z.object({ models: z.array(z.string()) }),
});

const holidays = z.object({
  periods: z.array(z.object({ name: z.string(), from: z.iso.date(), to: z.iso.date() })),
});

const band = { from: z.int().min(0), to: z.int().max(1440) };
const minutes = z.int().positive();
const rolling = z.array(z.strictObject({ maxMinutes: minutes, windowHours: minutes })).min(1);

/** Bands must follow one another and cover the whole day, so every report time has a limit. */
function coversDay(bands: { from: number; to: number }[]): boolean {
  return bands.every((b, i) => b.from === (bands[i - 1]?.to ?? 0) && b.to > b.from) && bands.at(-1)?.to === 1440;
}

const limits: z.ZodType<RuleSetLimits> = z.strictObject({
  flightTime: z.array(z.strictObject({ ...band, maxMinutes: minutes })).refine(coversDay, "Bands must cover 24 hours"),
  dutyPeriod: z
    .array(z.strictObject({ ...band, maxMinutesByLegs: z.array(minutes).min(1) }))
    .refine(coversDay, "Bands must cover 24 hours"),
  cumulativeFlightTime: rolling,
  cumulativeDutyPeriod: rolling,
  minRestMinutes: minutes,
  weeklyRest: z.strictObject({ minMinutes: minutes, windowHours: minutes }),
});

const ruleSetFile = z
  .object({
    id: z.string(),
    name: z.string(),
    limits,
    provenance: z.record(
      z.string(),
      z.object({ source: z.string(), confidence: z.enum(["evidenced", "estimated", "assumed"]), note: z.string() }),
    ),
  })
  .refine((r) => Object.keys(r.limits).every((key) => key in r.provenance), "Every limit needs a source");

function read<T>(path: string, schema: z.ZodType<T>): T {
  return schema.parse(JSON.parse(readFileSync(new URL(`../../seed/${path}`, import.meta.url), "utf8")));
}

export type SeedAirline = z.infer<typeof airlines>["airlines"][number];
export type SeedFamily = z.infer<typeof families>["families"][number];
export type SeedModels = z.infer<typeof models>;
export type HolidayPeriod = z.infer<typeof holidays>["periods"][number];

export const readAirlines = () => read("airlines.json", airlines).airlines;
export const readFamilies = () => read("aircraft-families.json", families).families;
export const readModels = () => read("aircraft-models.json", models);
export const readHolidays = () => read("holiday-periods.json", holidays).periods;

export function readAirline(icao: string): SeedAirline {
  const found = readAirlines().find((a) => a.icao === icao);
  if (!found) throw new Error(`Unknown airline "${icao}": add it to seed/airlines.json.`);
  return found;
}

/** ICAO codes of every base airport in a roster profile. */
export function readProfileAirports(fileName: string): string[] {
  const { bases } = read(`airlines/${fileName}`, profileSchema);
  return [...new Set(bases.value.flatMap((b) => b.airports.map((a) => a.icao)))];
}

export const readRuleSets = () =>
  readdirSync(new URL("../../seed/rule-sets", import.meta.url))
    .filter((name) => name.endsWith(".json"))
    .map((name) => read(`rule-sets/${name}`, ruleSetFile));
