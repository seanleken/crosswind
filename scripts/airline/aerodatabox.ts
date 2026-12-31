import type { AirportRow } from "@crosswind/db";
import { DateTime } from "luxon";
import { z } from "zod";
import { tally, type ObservedFlight, type SourceWeek } from "./source.ts";

export const SOURCE = "aerodatabox";
const LICENCE = "AeroDataBox Terms of Service, Starter plan (data may be cached for 7 days)";

const airportSchema = z.object({
  icao: z.string().optional(),
  iata: z.string().optional(),
  name: z.string().optional(),
  location: z.object({ lat: z.number(), lon: z.number() }).optional(),
  timeZone: z.string().optional(),
});
const movementSchema = z.object({
  airport: airportSchema.optional(),
  scheduledTime: z.object({ utc: z.string(), local: z.string() }).optional(),
  quality: z.array(z.string()).default([]),
});
const flightSchema = z.object({
  number: z.string(),
  codeshareStatus: z.string(),
  isCargo: z.boolean(),
  departure: movementSchema.optional(),
  arrival: movementSchema.optional(),
  aircraft: z.object({ reg: z.string().optional(), model: z.string().optional() }).optional(),
  airline: z.object({ iata: z.string().optional(), icao: z.string().optional() }).optional(),
});
type Flight = z.infer<typeof flightSchema>;

const bodySchema = z.object({
  departures: z.array(flightSchema).default([]),
  arrivals: z.array(flightSchema).default([]),
});

/** The file `airline fetch` writes: every response as received, plus what was asked for. */
export const fetchFileSchema = z.object({
  source: z.literal(SOURCE),
  airlineIcao: z.string(),
  weekStart: z.iso.date(),
  airports: z.array(z.string()).min(1),
  responses: z.array(
    z.object({ airport: z.string(), from: z.string(), to: z.string(), body: z.unknown() }),
  ),
});
export type FetchFile = z.infer<typeof fetchFileSchema>;

export interface Window {
  airport: string;
  from: string;
  to: string;
}

/** Two 12-hour windows a day, for seven days, at each airport. */
export function planWindows(airports: string[], weekStart: string): Window[] {
  const monday = DateTime.fromISO(weekStart, { zone: "utc" });
  if (!monday.isValid || monday.weekday !== 1) throw new Error(`${weekStart} is not a Monday.`);
  return airports.flatMap((airport) =>
    Array.from({ length: 7 }, (_, day) => monday.plus({ days: day }).toISODate()).flatMap((date) => [
      { airport, from: `${date}T00:00`, to: `${date}T11:59` },
      { airport, from: `${date}T12:00`, to: `${date}T23:59` },
    ]),
  );
}

export const windowKey = (w: Window) => `${w.airport} ${w.from}`;

/** The source writes "2026-12-07 05:55-05:00". */
function toIso(time: string): string | undefined {
  const iso = time.replace(" ", "T");
  return DateTime.fromISO(iso).isValid ? iso : undefined;
}

export function parseAeroDataBox(input: unknown, flightCodes: string[]): SourceWeek {
  const file = fetchFileSchema.parse(input);
  const fetched = new Set(file.responses.map(windowKey));
  const missing = planWindows(file.airports, file.weekStart).filter((w) => !fetched.has(windowKey(w)));
  if (missing.length > 0) {
    throw new Error(`The file is incomplete: ${String(missing.length)} requests are missing. Run the fetch again.`);
  }

  const codes = new Set(flightCodes);
  const airports = new Map<string, AirportRow>();
  const flights: ObservedFlight[] = [];
  const dropped: Record<string, number> = {};

  const read = (flight: Flight, hub: string, direction: "departure" | "arrival") => {
    const { airline, departure, arrival } = flight;
    if (!codes.has(airline?.icao ?? "") && !codes.has(airline?.iata ?? "")) return;
    for (const { airport } of [departure, arrival].filter((m) => m !== undefined)) {
      if (airport?.icao && airport.iata && airport.name && airport.location && airport.timeZone) {
        airports.set(airport.icao, {
          icao: airport.icao,
          iata: airport.iata,
          name: airport.name,
          latitude: airport.location.lat,
          longitude: airport.location.lon,
          timeZone: airport.timeZone,
        });
      }
    }
    if (flight.codeshareStatus === "IsCodeshared") {
      tally(dropped, "codeshare duplicate");
      return;
    }
    if (flight.isCargo) {
      tally(dropped, "cargo");
      return;
    }
    // The source leaves out the airport that was asked about.
    const originIcao = departure?.airport?.icao ?? (direction === "departure" ? hub : undefined);
    const destinationIcao = arrival?.airport?.icao ?? (direction === "arrival" ? hub : undefined);
    if (!originIcao || !destinationIcao) {
      tally(dropped, "no airport code");
      return;
    }
    const departs = departure?.scheduledTime && toIso(departure.scheduledTime.local);
    const arrives = arrival?.scheduledTime && toIso(arrival.scheduledTime.local);
    if (!departs || !arrives) {
      tally(dropped, "no scheduled time");
      return;
    }
    const registration = flight.aircraft?.reg;
    const live = [departure, arrival].some((m) => m.quality.includes("Live"));
    flights.push({
      flightNumber: flight.number.replaceAll(" ", ""),
      originIcao,
      destinationIcao,
      departure: departs,
      arrival: arrives,
      model: flight.aircraft?.model,
      registration,
      aircraftConfirmed: registration !== undefined || live,
    });
  };

  for (const response of file.responses) {
    const body = bodySchema.parse(response.body);
    for (const flight of body.departures) read(flight, response.airport, "departure");
    for (const flight of body.arrivals) read(flight, response.airport, "arrival");
  }

  return {
    source: SOURCE,
    licence: LICENCE,
    weekStart: file.weekStart,
    weekEnd: DateTime.fromISO(file.weekStart, { zone: "utc" }).plus({ days: 6 }).toISODate() ?? "",
    airports: [...airports.values()],
    flights,
    dropped,
  };
}
