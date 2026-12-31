import { datesFrom, daysBetween, toLocal, toMinute } from "./clock.ts";
import { ROSTER_DAYS, type Roster, type RosterTargets } from "./roster.ts";
import { summariseTrip, type TripDay, type TripSummary } from "./summarise-trip.ts";
import type { Base, Trip } from "./trip.ts";

export type RosterDay = { date: string; weekday: number } & (
  | { kind: "off" }
  /** `trip` counts from 0, `tripDay` from 1. */
  | ({ trip: number; tripDay: number } & TripDay)
);

export interface RosterSummary {
  days: RosterDay[];
  /** One for each trip, in the same order. */
  trips: TripSummary[];
  creditMinutes: number;
  blockMinutes: number;
  dutyMinutes: number;
  legs: number;
  daysOff: number;
  nightsAway: number;
  weekendDaysOff: number;
  duties: number;
  earlyReports: number;
}

/** What a trip is worth: its block time, or the guarantee for each duty if that is more. */
export function tripCredit(trip: Trip, blockMinutes: number, guaranteeMinutes: number): number {
  return Math.max(blockMinutes, guaranteeMinutes * trip.duties.length);
}

export function summariseRoster(roster: Roster, base: Base, targets: RosterTargets): RosterSummary {
  const local = (instant: string) => toLocal(toMinute(instant), base.timeZone);
  const trips = roster.trips.map((trip) => summariseTrip(trip, base));

  const days = datesFrom(roster.firstDate, ROSTER_DAYS).map(({ date, weekday }): RosterDay => ({
    date,
    weekday,
    kind: "off",
  }));
  roster.trips.forEach((trip, tripIndex) => {
    const [first] = trip.duties;
    const start = first ? daysBetween(roster.firstDate, local(first.report).date) : 0;
    trips[tripIndex]?.calendar.forEach((tripDay, i) => {
      const day = days[start + i];
      if (!day) return;
      const { date, weekday } = day;
      days[start + i] = { date, weekday, trip: tripIndex, tripDay: i + 1, ...tripDay };
    });
  });

  const total = (key: "blockMinutes" | "dutyMinutes" | "legs" | "nightsAway") =>
    trips.reduce((sum, t) => sum + t[key], 0);
  const duties = roster.trips.flatMap((t) => t.duties);
  const off = days.filter((d) => d.kind === "off");
  return {
    days,
    trips,
    creditMinutes: roster.trips.reduce(
      (sum, trip, i) => sum + tripCredit(trip, trips[i]?.blockMinutes ?? 0, targets.averageDailyGuaranteeMinutes),
      0,
    ),
    blockMinutes: total("blockMinutes"),
    dutyMinutes: total("dutyMinutes"),
    legs: total("legs"),
    daysOff: off.length,
    nightsAway: total("nightsAway"),
    weekendDaysOff: off.filter((d) => d.weekday > 5).length,
    duties: duties.length,
    earlyReports: duties.filter((d) => local(d.report).minuteOfDay < targets.earlyReportBefore).length,
  };
}
