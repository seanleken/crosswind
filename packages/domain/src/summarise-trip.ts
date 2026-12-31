import { daysBetween, toLocal, toMinute } from "./clock.ts";
import type { Airport, Base, Trip } from "./trip.ts";

export interface DutySummary {
  /** Day of the trip at base, counting from 1. */
  day: number;
  /** Report until the aircraft parks: the period the regulator limits. */
  dutyMinutes: number;
  blockMinutes: number;
  /** Release until the next report. Undefined after the last duty. */
  restMinutes: number | undefined;
}

/** What happens on one day of a trip, by date at base. */
export type TripDay =
  /** Reports for these duties: nearly always one, but a short rest can put two reports on one date. */
  | { kind: "flying"; duties: number[] }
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
    return {
      day: daysBetween(firstDate, dateOf(duty.report)) + 1,
      dutyMinutes: toMinute(duty.legs.at(-1)?.arrival ?? duty.release) - toMinute(duty.report),
      blockMinutes: duty.legs.reduce((sum, l) => sum + toMinute(l.arrival) - toMinute(l.departure), 0),
      restMinutes: next && toMinute(next.report) - toMinute(duty.release),
    };
  });
  const total = (key: "blockMinutes" | "dutyMinutes") => duties.reduce((sum, d) => sum + d[key], 0);
  const days = daysBetween(firstDate, dateOf(last.release)) + 1;
  const calendar = Array.from({ length: days }, (_, i): TripDay => {
    const reporting = duties.flatMap((d, duty) => (d.day === i + 1 ? [duty] : []));
    if (reporting.length > 0) return { kind: "flying", duties: reporting };
    const before = duties.findLastIndex((d) => d.day <= i);
    const airport = trip.duties[before]?.legs.at(-1)?.destination;
    return airport && before < duties.length - 1
      ? { kind: "layover", airport }
      : { kind: "release", duty: duties.length - 1 };
  });
  return {
    days,
    calendar,
    legs: trip.duties.reduce((sum, d) => sum + d.legs.length, 0),
    blockMinutes: total("blockMinutes"),
    dutyMinutes: total("dutyMinutes"),
    // Counted by date, not by stop: a long layover can cover two nights. Up to the last report, because a
    // pilot released at base after midnight goes home.
    nightsAway: daysBetween(firstDate, dateOf(last.report)),
    duties,
  };
}
