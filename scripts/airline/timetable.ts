import type { LegRow } from "@crosswind/db";
import { DateTime } from "luxon";
import type { ModelMatch } from "./models.ts";
import type { HolidayPeriod } from "./seed-files.ts";
import { tally, type ObservedFlight, type SourceWeek } from "./source.ts";

export interface Timetable {
  legs: LegRow[];
  /** Flights by the source's model name, for models on the skip list. */
  skippedByModel: Record<string, number>;
  /** Flights by model name, for names the seed file does not know. Anything here must stop the import. */
  unmapped: Record<string, number>;
  dropped: Record<string, number>;
}

interface Sighting {
  flight: ObservedFlight;
  departure: DateTime<true>;
  arrival: DateTime<true>;
  match: ModelMatch;
  model: string;
}

function parse(time: string): DateTime<true> {
  const parsed = DateTime.fromISO(time, { setZone: true });
  if (!parsed.isValid) throw new Error(`Not a valid time: ${time}`);
  return parsed;
}

/** The most frequent value. Ties go to the first in alphabetical order, so the result never varies. */
function mostCommon(values: string[]): string | undefined {
  const counts: Record<string, number> = {};
  for (const value of values) tally(counts, value);
  return Object.entries(counts).sort(([a, x], [b, y]) => y - x || (a < b ? -1 : 1))[0]?.[0];
}

/** Turns a week of single flights into weekly legs. */
export function buildTimetable(
  week: SourceWeek,
  matchModel: (name: string) => ModelMatch | undefined,
): Timetable {
  const skippedByModel: Record<string, number> = {};
  const unmapped: Record<string, number> = {};
  const dropped = { ...week.dropped };

  // A flight between two fetched airports appears twice. Keep the sighting that knows the aircraft.
  const unique = new Map<string, ObservedFlight>();
  for (const flight of week.flights) {
    const departure = parse(flight.departure).toUTC().toISO();
    const key = [flight.flightNumber, flight.originIcao, flight.destinationIcao, departure].join(" ");
    const seen = unique.get(key);
    if (!seen || rank(flight) > rank(seen)) unique.set(key, flight);
  }

  const isPlausible = blockTimeCheck([...unique.values()]);
  const sightings: Sighting[] = [];
  for (const flight of unique.values()) {
    if (!flight.model) {
      tally(dropped, "no aircraft model");
      continue;
    }
    const match = matchModel(flight.model);
    if (!match) {
      tally(unmapped, flight.model);
      continue;
    }
    const departure = parse(flight.departure);
    const arrival = parse(flight.arrival);
    if (arrival.toMillis() <= departure.toMillis()) {
      tally(dropped, "arrives before it departs");
      continue;
    }
    if (!isPlausible(flight)) {
      tally(dropped, "flight time does not fit the route");
      continue;
    }
    // A late flight can still be on the board when the week begins, though it was due the day before.
    if (departure.toISODate() < week.weekStart && arrival.toISODate() < week.weekStart) {
      tally(dropped, "due before the week");
      continue;
    }
    sightings.push({ flight, departure, arrival, match, model: flight.model });
  }

  const kept = onePerWeekday(sightings, week);
  if (kept.length < sightings.length) tally(dropped, "repeats another flight that weekday", sightings.length - kept.length);
  const groups = groupBy(kept, (s) =>
    [route(s.flight), times(s), dayOffset(s.departure, s.arrival), s.arrival.diff(s.departure, "minutes").minutes].join(" "),
  );

  const legs: LegRow[] = [];
  for (const sightings of groups.values()) {
    const [first] = sightings;
    if (!first) continue;
    // Confirmed aircraft outvote timetable guesses.
    const confirmed = sightings.filter((s) => s.flight.aircraftConfirmed);
    const voters = confirmed.length > 0 ? confirmed : sightings;
    const familyId = mostCommon(voters.map((s) => (s.match.kind === "skip" ? "" : s.match.familyId)));
    if (!familyId) {
      for (const s of sightings) tally(skippedByModel, s.model);
      continue;
    }
    const type = mostCommon(
      confirmed.flatMap((s) =>
        s.match.kind === "type" && s.match.familyId === familyId ? [s.match.type] : [],
      ),
    );
    const registrations: Record<string, string> = {};
    let daysOfWeek = 0;
    for (const { flight, departure } of sightings) {
      daysOfWeek |= 1 << (departure.weekday - 1);
      if (flight.registration) registrations[departure.toISODate()] = flight.registration;
    }
    legs.push({
      flightNumber: first.flight.flightNumber,
      originIcao: first.flight.originIcao,
      destinationIcao: first.flight.destinationIcao,
      departureLocal: first.departure.toFormat("HH:mm"),
      arrivalLocal: first.arrival.toFormat("HH:mm"),
      arrivalDayOffset: dayOffset(first.departure, first.arrival),
      blockMinutes: first.arrival.diff(first.departure, "minutes").minutes,
      daysOfWeek,
      validFrom: week.weekStart,
      validTo: week.weekEnd,
      familyId,
      aircraftTypeIcao: type ?? null,
      registrations,
    });
  }
  return { legs, skippedByModel, unmapped, dropped };
}

const route = (f: ObservedFlight) => [f.flightNumber, f.originIcao, f.destinationIcao].join(" ");
const times = (s: Sighting) => `${s.departure.toFormat("HH:mm")} ${s.arrival.toFormat("HH:mm")}`;

function groupBy<T>(items: T[], key: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const group = groups.get(key(item));
    if (group) group.push(item);
    else groups.set(key(item), [item]);
  }
  return groups;
}

/**
 * A flight number flies a route once a day, but the source can list it twice.
 *
 * An overnight arrival on Monday left on the Sunday before the week. It stands in for this week's Sunday
 * flight, whose arrival falls after the last request, unless this week's was seen too. When one date has
 * two sets of times, the set seen most often in the week is kept.
 */
function onePerWeekday(sightings: Sighting[], { weekStart, weekEnd }: SourceWeek): Sighting[] {
  return [...groupBy(sightings, (s) => route(s.flight)).values()].flatMap((flown) => {
    const usual = new Map([...groupBy(flown, times)].map(([key, group]) => [key, group.length]));
    return [...groupBy(flown, (s) => String(s.departure.weekday)).values()].flatMap((sameDay) => {
      const inWeek = sameDay.filter((s) => s.departure.toISODate() >= weekStart && s.departure.toISODate() <= weekEnd);
      return (inWeek.length > 0 ? inWeek : sameDay)
        .sort((a, b) => (usual.get(times(b)) ?? 0) - (usual.get(times(a)) ?? 0) || (times(a) < times(b) ? -1 : 1))
        .slice(0, 1);
    });
  });
}

/** A route needs this many flights before its usual time is trusted. */
const MIN_FLIGHTS = 5;
/** How far a flight time may be from the route's median: this many minutes, or this share if longer. */
const TOLERANCE_MINUTES = 25;
const TOLERANCE_SHARE = 0.1;

/**
 * For a badly delayed flight the source sometimes gives the actual departure as the scheduled one, which
 * makes the flight look far too short. Such a flight stands out from the others on its route.
 */
function blockTimeCheck(flights: ObservedFlight[]): (flight: ObservedFlight) => boolean {
  const pair = (f: ObservedFlight) => `${f.originIcao} ${f.destinationIcao}`;
  const minutes = (f: ObservedFlight) => parse(f.arrival).diff(parse(f.departure), "minutes").minutes;
  const byRoute = new Map<string, number[]>();
  for (const flight of flights) {
    const times = byRoute.get(pair(flight)) ?? [];
    times.push(minutes(flight));
    byRoute.set(pair(flight), times);
  }
  const usual = new Map<string, number>();
  for (const [key, times] of byRoute) {
    const median = times.sort((a, b) => a - b)[Math.floor(times.length / 2)];
    if (times.length >= MIN_FLIGHTS && median !== undefined) usual.set(key, median);
  }
  return (flight) => {
    const median = usual.get(pair(flight));
    if (median === undefined) return true;
    return Math.abs(minutes(flight) - median) <= Math.max(TOLERANCE_MINUTES, median * TOLERANCE_SHARE);
  };
}

function rank(flight: ObservedFlight): number {
  return (flight.registration ? 4 : 0) + (flight.aircraftConfirmed ? 2 : 0) + (flight.model ? 1 : 0);
}

/** Calendar days between two local dates. */
function dayOffset(departure: DateTime<true>, arrival: DateTime<true>): number {
  const day = (t: DateTime<true>) => DateTime.fromISO(t.toISODate(), { zone: "utc" });
  return day(arrival).diff(day(departure), "days").days;
}

/** Airports a pilot could be flown to from a hub with no leg back to it, per family. */
export function findDeadEnds(legs: LegRow[], hubs: string[]): string[] {
  const pairs = new Set(legs.map((l) => `${l.familyId} ${l.originIcao} ${l.destinationIcao}`));
  const deadEnds = legs
    .filter((l) => hubs.includes(l.originIcao))
    .filter((l) => !pairs.has(`${l.familyId} ${l.destinationIcao} ${l.originIcao}`))
    .map((l) => `${l.familyId}: ${l.originIcao} to ${l.destinationIcao}`);
  return [...new Set(deadEnds)].sort();
}

export function overlappingHolidays(from: string, to: string, periods: HolidayPeriod[]): string[] {
  return periods.filter((p) => p.from <= to && p.to >= from).map((p) => p.name);
}
