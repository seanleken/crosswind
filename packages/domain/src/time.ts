import { DateTime } from "luxon";

/*
 * Luxon is Crosswind's one date and time library: Temporal is not available in Node 24.
 * Instants are ISO 8601 strings in UTC. The current time is always passed in, never read here.
 */

function parseUtc(instant: string): DateTime<true> {
  const parsed = DateTime.fromISO(instant, { zone: "utc" });
  if (!parsed.isValid) {
    throw new RangeError(`Not a valid ISO 8601 instant: ${instant}`);
  }
  return parsed;
}

/** `1055Z` */
export function formatZulu(instant: string): string {
  return `${parseUtc(instant).toFormat("HHmm")}Z`;
}

/** `0555L ATL` */
export function formatLocal(instant: string, timeZone: string, iata: string): string {
  const local = parseUtc(instant).setZone(timeZone);
  if (!local.isValid) {
    throw new RangeError(`Not a valid IANA time zone: ${timeZone}`);
  }
  return `${local.toFormat("HHmm")}L ${iata}`;
}

/** The day of the week somewhere, Monday being 1. */
export function weekdayAt(instant: string, timeZone: string): number {
  const local = parseUtc(instant).setZone(timeZone);
  if (!local.isValid) {
    throw new RangeError(`Not a valid IANA time zone: ${timeZone}`);
  }
  return local.weekday;
}

/** Whole minutes from one instant to a later one. */
export function minutesBetween(from: string, to: string): number {
  return parseUtc(to).diff(parseUtc(from), "minutes").minutes;
}

/** `07:45` */
export function formatDuration(minutes: number): string {
  if (!Number.isInteger(minutes) || minutes < 0) {
    throw new RangeError(`Not a whole, non-negative number of minutes: ${String(minutes)}`);
  }
  const hours = Math.floor(minutes / 60);
  return `${String(hours).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}
