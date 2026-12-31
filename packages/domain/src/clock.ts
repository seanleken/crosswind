import { DateTime } from "luxon";

/*
 * Inside the engine an instant is a whole number of minutes since 1970 UTC, so comparing and adding are
 * plain arithmetic. Luxon does every conversion to and from local time.
 */
export type Minute = number;

export function toMinute(instant: string): Minute {
  const parsed = DateTime.fromISO(instant, { zone: "utc" });
  if (!parsed.isValid) throw new RangeError(`Not a valid ISO 8601 instant: ${instant}`);
  return parsed.toMillis() / 60_000;
}

/** `2026-12-07T10:55:00Z` */
export function toInstant(minute: Minute): string {
  const parsed = DateTime.fromMillis(minute * 60_000, { zone: "utc" });
  if (!parsed.isValid) throw new RangeError(`Not a valid minute: ${String(minute)}`);
  return parsed.toISO({ suppressMilliseconds: true });
}

export interface LocalTime {
  /** ISO date. */
  date: string;
  /** Minutes after local midnight. */
  minuteOfDay: number;
}

export function toLocal(minute: Minute, timeZone: string): LocalTime {
  const local = DateTime.fromMillis(minute * 60_000, { zone: timeZone });
  if (!local.isValid) throw new RangeError(`Not a valid IANA time zone: ${timeZone}`);
  return { date: local.toISODate(), minuteOfDay: local.hour * 60 + local.minute };
}

/** The minute a local wall-clock time falls on. */
export function fromLocal(date: string, time: string, timeZone: string): Minute {
  const local = DateTime.fromISO(`${date}T${time}`, { zone: timeZone });
  if (!local.isValid) throw new RangeError(`Not a valid local time: ${date} ${time} ${timeZone}`);
  return local.toMillis() / 60_000;
}

/**
 * Converts many times on one date in one zone. Same answers as `fromLocal`, but it asks Luxon only once
 * unless the clocks change that day.
 */
export function localClock(date: string, timeZone: string): (time: string) => Minute {
  const midnight = DateTime.fromISO(date, { zone: timeZone });
  if (!midnight.isValid) throw new RangeError(`Not a valid date or time zone: ${date} ${timeZone}`);
  if (midnight.offset !== midnight.plus({ days: 1 }).offset) return (time) => fromLocal(date, time, timeZone);
  const start = midnight.toMillis() / 60_000;
  return (time) => start + Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
}

/** ISO dates from `first`, with their ISO weekday (Monday is 1). */
export function datesFrom(first: string, days: number): { date: string; weekday: number }[] {
  const start = DateTime.fromISO(first, { zone: "utc" });
  if (!start.isValid) throw new RangeError(`Not a valid date: ${first}`);
  return Array.from({ length: days }, (_, i) => {
    const day = start.plus({ days: i });
    return { date: day.toISODate(), weekday: day.weekday };
  });
}

export function addDays(date: string, days: number): string {
  const day = DateTime.fromISO(date, { zone: "utc" });
  if (!day.isValid) throw new RangeError(`Not a valid date: ${date}`);
  return day.plus({ days }).toISODate();
}

/** Whole days from one ISO date to another. */
export function daysBetween(from: string, to: string): number {
  const zone = { zone: "utc" };
  return DateTime.fromISO(to, zone).diff(DateTime.fromISO(from, zone), "days").days;
}
