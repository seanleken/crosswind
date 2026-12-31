/*
 * A regulator's limits, as data. Times of day are minutes after local midnight at the pilot's home base,
 * and bands run from `from` up to but not including `to`. The checker that applies them is separate.
 */

export interface FlightTimeBand {
  from: number;
  to: number;
  maxMinutes: number;
}

export interface DutyPeriodBand {
  from: number;
  to: number;
  /** For 1 leg, 2 legs and so on. The last entry covers every higher number of legs. */
  maxMinutesByLegs: number[];
}

export interface RollingLimit {
  maxMinutes: number;
  windowHours: number;
}

export interface RuleSetLimits {
  /** Most flight time in one duty, by report time, for two pilots. */
  flightTime: FlightTimeBand[];
  /** Longest duty, by report time and number of legs, for two pilots. */
  dutyPeriod: DutyPeriodBand[];
  cumulativeFlightTime: RollingLimit[];
  cumulativeDutyPeriod: RollingLimit[];
  /** Rest before any duty. */
  minRestMinutes: number;
  /** One unbroken rest this long within every window. */
  weeklyRest: { minMinutes: number; windowHours: number };
}
