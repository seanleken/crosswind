import { daysBetween, toLocal, toMinute } from "./clock.ts";
import type { Base, Trip } from "./trip.ts";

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

export interface TripSummary {
  days: number;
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
  return {
    days: nightsAway + 1,
    legs: trip.duties.reduce((sum, d) => sum + d.legs.length, 0),
    blockMinutes: total("blockMinutes"),
    dutyMinutes: total("dutyMinutes"),
    nightsAway,
    duties,
  };
}
