import { checkTrip, type TripRule, type TripRules } from "./check-trip.ts";
import { datesFrom, daysBetween, toLocal, toMinute } from "./clock.ts";
import { busiestWindow, longestRestBefore } from "./rolling.ts";
import { ROSTER_DAYS, type Roster, type RosterTargets } from "./roster.ts";
import { summariseRoster } from "./summarise-roster.ts";
import { formatDuration } from "./time.ts";

export type RosterRule =
  | TripRule
  | "wrong-start-day"
  | "outside-roster"
  | "trips-overlap"
  | "too-much-flying"
  | "too-much-duty"
  | "no-weekly-rest"
  | "credit-out-of-range"
  | "too-few-days-off";

export interface RosterViolation {
  rule: RosterRule;
  /** Which trip, counting from 0. Undefined when the whole roster is at fault. */
  trip?: number;
  detail: string;
}

export type RosterCheckResult = { legal: true } | { legal: false; violations: RosterViolation[] };

/** Checks any roster against the rules, knowing nothing about how it was made. */
export function checkRoster(roster: Roster, rules: TripRules & { targets: RosterTargets }): RosterCheckResult {
  const { limits, base, targets } = rules;
  const violations: RosterViolation[] = [];

  roster.trips.forEach((trip, index) => {
    const result = checkTrip(trip, rules);
    if (result.legal) return;
    violations.push(
      ...result.violations.map((v) => ({
        rule: v.rule,
        trip: index,
        detail: `Duty ${String(v.duty + 1)}: ${v.detail}`,
      })),
    );
  });
  // The sums below need trips that hold together.
  if (violations.some((v) => v.rule === "empty-trip" || v.rule === "impossible-times")) {
    return { legal: false, violations };
  }

  if (datesFrom(roster.firstDate, 1)[0]?.weekday !== 1) {
    violations.push({ rule: "wrong-start-day", detail: `${roster.firstDate} is not a Monday` });
  }

  let previousRelease: number | undefined;
  roster.trips.forEach((trip, index) => {
    const report = toMinute(trip.duties[0]?.report ?? "");
    const release = toMinute(trip.duties.at(-1)?.release ?? "");
    const first = daysBetween(roster.firstDate, toLocal(report, base.timeZone).date);
    const last = daysBetween(roster.firstDate, toLocal(release, base.timeZone).date);
    if (first < 0 || last >= ROSTER_DAYS) {
      violations.push({ rule: "outside-roster", trip: index, detail: `Covers days ${String(first + 1)} to ${String(last + 1)}` });
    }
    if (previousRelease !== undefined) {
      const rest = report - previousRelease;
      if (rest < 0) {
        violations.push({ rule: "trips-overlap", trip: index, detail: "Starts before the last trip ends" });
      } else if (rest < limits.minRestMinutes) {
        violations.push({ rule: "short-rest", trip: index, detail: `${formatDuration(rest)} after the last trip` });
      }
    }
    previousRelease = release;
  });

  const duties = roster.trips.flatMap((trip, index) => trip.duties.map((duty) => ({ duty, trip: index })));
  const flights = duties.flatMap(({ duty }) =>
    duty.legs.map((l) => ({ start: toMinute(l.departure), end: toMinute(l.arrival) })),
  );
  const dutyPeriods = duties.map(({ duty }) => ({
    start: toMinute(duty.report),
    end: toMinute(duty.legs.at(-1)?.arrival ?? duty.release),
  }));
  for (const [rule, periods, rolling] of [
    ["too-much-flying", flights, limits.cumulativeFlightTime],
    ["too-much-duty", dutyPeriods, limits.cumulativeDutyPeriod],
  ] as const) {
    for (const { maxMinutes, windowHours } of rolling) {
      const most = busiestWindow(periods, windowHours * 60);
      if (most > maxMinutes) {
        violations.push({
          rule,
          detail: `${formatDuration(most)} in ${String(windowHours)} hours, limit ${formatDuration(maxMinutes)}`,
        });
      }
    }
  }

  const { minMinutes, windowHours } = limits.weeklyRest;
  const onDuty = duties.map(({ duty }) => ({ start: toMinute(duty.report), end: toMinute(duty.release) }));
  duties.forEach(({ trip }, index) => {
    const rest = longestRestBefore(onDuty, index, windowHours * 60);
    if (rest < minMinutes) {
      violations.push({
        rule: "no-weekly-rest",
        trip,
        detail: `At most ${formatDuration(rest)} free in the ${String(windowHours)} hours before a report`,
      });
    }
  });

  const { creditMinutes, daysOff } = summariseRoster(roster, base, targets);
  if (creditMinutes < targets.creditMinutes.min || creditMinutes > targets.creditMinutes.max) {
    violations.push({ rule: "credit-out-of-range", detail: formatDuration(creditMinutes) });
  }
  if (daysOff < targets.daysOff.min) {
    violations.push({ rule: "too-few-days-off", detail: `${String(daysOff)}, needs ${String(targets.daysOff.min)}` });
  }

  return violations.length === 0 ? { legal: true } : { legal: false, violations };
}
