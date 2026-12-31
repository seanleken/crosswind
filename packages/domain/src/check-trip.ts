import { toLocal, toMinute } from "./clock.ts";
import { maxDutyPeriod, maxFlightTime } from "./limits.ts";
import type { RuleSetLimits } from "./rule-set.ts";
import { formatDuration } from "./time.ts";
import type { Base, DutyTimes, Trip } from "./trip.ts";

export type TripRule =
  | "empty-trip"
  | "starts-away-from-base"
  | "ends-away-from-start"
  | "broken-chain"
  | "impossible-times"
  | "short-turnaround"
  | "wrong-family"
  | "wrong-report-time"
  | "wrong-release-time"
  | "duty-too-long"
  | "flight-time-too-long"
  | "short-rest";

export interface Violation {
  rule: TripRule;
  /** Which duty, counting from 0. */
  duty: number;
  detail: string;
}

export type CheckResult = { legal: true } | { legal: false; violations: Violation[] };

export interface TripRules {
  limits: RuleSetLimits;
  dutyTimes: DutyTimes;
  base: Base;
  familyId: string;
}

/**
 * Checks any trip against the rules, knowing nothing about how it was made.
 * The limits on a week or a month need a whole roster, so they are not checked here.
 */
export function checkTrip(trip: Trip, { limits, dutyTimes, base, familyId }: TripRules): CheckResult {
  const violations: Violation[] = [];
  const add = (rule: TripRule, duty: number, detail: string) => violations.push({ rule, duty, detail });

  const legs = trip.duties.flatMap((d) => d.legs);
  const [first] = legs;
  const last = legs.at(-1);
  if (!first || !last || trip.duties.some((d) => d.legs.length === 0)) {
    return { legal: false, violations: [{ rule: "empty-trip", duty: 0, detail: "Every duty needs a leg" }] };
  }

  if (!base.airports.includes(first.origin.icao)) {
    add("starts-away-from-base", 0, `${first.origin.iata} is not in base ${base.code}`);
  }
  if (last.destination.icao !== first.origin.icao) {
    add(
      "ends-away-from-start",
      trip.duties.length - 1,
      `Starts at ${first.origin.iata}, ends at ${last.destination.iata}`,
    );
  }

  let location = first.origin.icao;
  let previousRelease: number | undefined;

  trip.duties.forEach((duty, index) => {
    const report = toMinute(duty.report);
    const release = toMinute(duty.release);
    let flightTime = 0;
    let previousArrival: number | undefined;

    for (const leg of duty.legs) {
      const departure = toMinute(leg.departure);
      const arrival = toMinute(leg.arrival);
      if (leg.origin.icao !== location) {
        add("broken-chain", index, `${leg.flightNumber} leaves ${leg.origin.icao}, but the pilot is at ${location}`);
      }
      if (arrival <= departure) {
        add("impossible-times", index, `${leg.flightNumber} arrives before it departs`);
      }
      if (previousArrival !== undefined && departure - previousArrival < dutyTimes.minTurnaroundMinutes) {
        add(
          "short-turnaround",
          index,
          `${String(departure - previousArrival)} minutes before ${leg.flightNumber}, needs ${String(dutyTimes.minTurnaroundMinutes)}`,
        );
      }
      if (leg.familyId !== familyId) {
        add("wrong-family", index, `${leg.flightNumber} is flown by ${leg.familyId}, not ${familyId}`);
      }
      flightTime += Math.max(0, arrival - departure);
      previousArrival = arrival;
      location = leg.destination.icao;
    }

    const firstDeparture = toMinute(duty.legs[0]?.departure ?? duty.report);
    const parked = previousArrival ?? release;
    if (firstDeparture - report !== dutyTimes.reportBeforeDepartureMinutes) {
      add("wrong-report-time", index, `Report is ${String(firstDeparture - report)} minutes before departure`);
    }
    if (release - parked !== dutyTimes.releaseAfterArrivalMinutes) {
      add("wrong-release-time", index, `Release is ${String(release - parked)} minutes after arrival`);
    }

    // The regulator's duty period ends when the aircraft parks. Release comes later, and starts the rest.
    const { minuteOfDay } = toLocal(report, base.timeZone);
    const maxDuty = maxDutyPeriod(limits, minuteOfDay, duty.legs.length);
    if (parked - report > maxDuty) {
      add("duty-too-long", index, `${formatDuration(parked - report)}, limit ${formatDuration(maxDuty)}`);
    }
    const maxFlying = maxFlightTime(limits, minuteOfDay);
    if (flightTime > maxFlying) {
      add("flight-time-too-long", index, `${formatDuration(flightTime)}, limit ${formatDuration(maxFlying)}`);
    }
    if (previousRelease !== undefined && report - previousRelease < limits.minRestMinutes) {
      add("short-rest", index, `${String(report - previousRelease)} minutes, needs ${String(limits.minRestMinutes)}`);
    }
    previousRelease = release;
  });

  return violations.length === 0 ? { legal: true } : { legal: false, violations };
}
