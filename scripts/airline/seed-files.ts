import { readFileSync } from "node:fs";
import { z } from "zod";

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

const profile = z.object({
  bases: z.object({
    value: z.array(z.object({ airports: z.array(z.object({ icao: z.string() })) })),
  }),
});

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
  const { bases } = read(`airlines/${fileName}`, profile);
  return [...new Set(bases.value.flatMap((b) => b.airports.map((a) => a.icao)))];
}
