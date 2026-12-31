import type { RuleSetLimits } from "./rule-set.ts";

function bandAt<T extends { from: number; to: number }>(bands: readonly T[], minuteOfDay: number): T {
  const band = bands.find((b) => minuteOfDay >= b.from && minuteOfDay < b.to);
  if (!band) throw new RangeError(`No limit covers minute ${String(minuteOfDay)} of the day`);
  return band;
}

/** Longest duty for a report at this local time with this many legs. */
export function maxDutyPeriod(limits: RuleSetLimits, reportMinuteOfDay: number, legs: number): number {
  const byLegs = bandAt(limits.dutyPeriod, reportMinuteOfDay).maxMinutesByLegs;
  const max = byLegs[Math.min(legs, byLegs.length) - 1];
  if (max === undefined) throw new RangeError(`No limit covers ${String(legs)} legs`);
  return max;
}

/** Most flight time for a duty with a report at this local time. */
export function maxFlightTime(limits: RuleSetLimits, reportMinuteOfDay: number): number {
  return bandAt(limits.flightTime, reportMinuteOfDay).maxMinutes;
}
