import { datesFrom, localClock, type Minute } from "./clock.ts";
import type { Airport } from "./trip.ts";

/** A leg as the schedule holds it: local times and a mask of weekdays, Monday being 1. */
export interface WeeklyLeg {
  flightNumber: string;
  origin: Airport;
  destination: Airport;
  /** HH:MM at the origin. */
  departureLocal: string;
  blockMinutes: number;
  daysOfWeek: number;
  familyId: string;
  aircraftType: string | null;
}

/** One departure on one date. */
export interface Flight {
  leg: WeeklyLeg;
  departure: Minute;
  arrival: Minute;
}

export type Timetable = ReadonlyMap<string, readonly Flight[]>;

/** Every departure over the given days, by origin, in time order. */
export function expandTimetable(legs: readonly WeeklyLeg[], firstDate: string, days: number): Timetable {
  const dates = datesFrom(firstDate, days);
  const clocks = new Map<string, (time: string) => Minute>();
  const departureOf = (date: string, leg: WeeklyLeg): Minute => {
    const key = `${date} ${leg.origin.timeZone}`;
    const clock = clocks.get(key) ?? localClock(date, leg.origin.timeZone);
    clocks.set(key, clock);
    return clock(leg.departureLocal);
  };

  const byOrigin = new Map<string, Flight[]>();
  for (const leg of legs) {
    const flights = byOrigin.get(leg.origin.icao) ?? [];
    byOrigin.set(leg.origin.icao, flights);
    for (const { date, weekday } of dates) {
      if ((leg.daysOfWeek & (1 << (weekday - 1))) === 0) continue;
      const departure = departureOf(date, leg);
      flights.push({ leg, departure, arrival: departure + leg.blockMinutes });
    }
  }
  // The flight number settles ties, so the order never depends on how the rows were read.
  for (const flights of byOrigin.values()) {
    flights.sort((a, b) => a.departure - b.departure || compare(sortKey(a), sortKey(b)));
  }
  return byOrigin;
}

const sortKey = (f: Flight) => `${f.leg.flightNumber} ${f.leg.destination.icao} ${String(f.arrival)}`;
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Flights leaving an airport from `earliest` to `latest`, both included. */
export function departures(
  timetable: Timetable,
  airport: string,
  earliest: Minute,
  latest: Minute,
): readonly Flight[] {
  const flights = timetable.get(airport) ?? [];
  const start = firstAtOrAfter(flights, earliest);
  const end = firstAtOrAfter(flights, latest + 1);
  return flights.slice(start, end);
}

function firstAtOrAfter(flights: readonly Flight[], minute: Minute): number {
  let low = 0;
  let high = flights.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((flights[middle]?.departure ?? Infinity) < minute) low = middle + 1;
    else high = middle;
  }
  return low;
}
