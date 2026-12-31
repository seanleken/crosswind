import { daysBetween, toLocal, toMinute } from "./clock.ts";
import type { Airport, Base, Trip } from "./trip.ts";

export interface DutySummary {
  /** Day of the trip at base, counting from 1. */
  day: number;
  /** ISO weekday at base, Monday being 1. */
  weekday: number;
  /** Report until the aircraft parks: the period the regulator limits. */
  dutyMinutes: number;
  blockMinutes: number;
  /** Release until the next report. Undefined after the last duty. */
  restMinutes: number | undefined;
}

/** What happens on one day of a trip, by date at base. */
export type TripDay =
  /** Reports for this duty. */
  | { kind: "flying"; duty: number }
  /** Away with no report. */
  | { kind: "layover"; airport: Airport }
  /** The last duty ran past midnight and is released on this day. */
  | { kind: "release"; duty: number };

export interface TripSummary {
  days: number;
  /** One entry for each of `days`. */
  calendar: TripDay[];
  legs: number;
  blockMinutes: number;
  dutyMinutes: number;
  nightsAway: number;
  duties: DutySummary[];
}

export function summariseTrip(trip: Trip, base: Base): TripSummary {
  const dateOf = (instant: string) => toLocal(toMinute(instant), base.timeZone).date;
  const first = trip.duties[0];
  const last = trip.duties.at(-1);
  if (!first || !last) throw new RangeError("A trip needs at least one duty");
  const firstDate = dateOf(first.report);

  const duties = trip.duties.map((duty, i): DutySummary => {
    const next = trip.duties[i + 1];
    const date = dateOf(duty.report);
    return {
      day: daysBetween(firstDate, date) + 1,
      // 5 January 1970 was a Monday.
      weekday: (((daysBetween("1970-01-05", date) % 7) + 7) % 7) + 1,
      dutyMinutes: toMinute(duty.legs.at(-1)?.arrival ?? duty.release) - toMinute(duty.report),
      blockMinutes: duty.legs.reduce((sum, l) => sum + toMinute(l.arrival) - toMinute(l.departure), 0),
      restMinutes: next && toMinute(next.report) - toMinute(duty.release),
    };
  });
  const total = (key: "blockMinutes" | "dutyMinutes") => duties.reduce((sum, d) => sum + d[key], 0);
  // Counted by date, not by stop: a long layover can cover two nights.
  const nightsAway = daysBetween(firstDate, dateOf(last.release));
  const calendar = Array.from({ length: nightsAway + 1 }, (_, i): TripDay => {
    const duty = duties.findIndex((d) => d.day === i + 1);
    if (duty !== -1) return { kind: "flying", duty };
    const before = duties.findLastIndex((d) => d.day <= i);
    const airport = trip.duties[before]?.legs.at(-1)?.destination;
    return airport && before < duties.length - 1
      ? { kind: "layover", airport }
      : { kind: "release", duty: duties.length - 1 };
  });
  return {
    days: nightsAway + 1,
    calendar,
    legs: trip.duties.reduce((sum, d) => sum + d.legs.length, 0),
    blockMinutes: total("blockMinutes"),
    dutyMinutes: total("dutyMinutes"),
    nightsAway,
    duties,
  };
}
