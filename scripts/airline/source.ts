import type { AirportRow } from "@crosswind/db";

/** What every schedule source is turned into. The rest of the import knows nothing about the source. */
export interface SourceWeek {
  source: string;
  licence: string;
  /** Monday and Sunday, ISO dates. */
  weekStart: string;
  weekEnd: string;
  airports: AirportRow[];
  flights: ObservedFlight[];
  /** Flights the adapter dropped, counted by reason. */
  dropped: Record<string, number>;
}

/** One flight on one day, with scheduled times only. */
export interface ObservedFlight {
  flightNumber: string;
  originIcao: string;
  destinationIcao: string;
  /** ISO 8601 with the airport's own offset. */
  departure: string;
  arrival: string;
  /** The source's own text. */
  model: string | undefined;
  registration: string | undefined;
  /** False when the aircraft comes from the timetable alone, so its exact variant cannot be trusted. */
  aircraftConfirmed: boolean;
}

/** Counts by key. */
export function tally(counts: Record<string, number>, key: string, by = 1): void {
  counts[key] = (counts[key] ?? 0) + by;
}
