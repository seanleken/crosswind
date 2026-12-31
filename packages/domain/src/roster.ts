import type { Trip } from "./trip.ts";

export const ROSTER_DAYS = 28;

export const SENIORITIES = ["junior", "mid", "senior"] as const;
export type Seniority = (typeof SENIORITIES)[number];

/** Four weeks of trips. Every day without a trip is a day off. */
export interface Roster {
  /** ISO date at base. Always a Monday. */
  firstDate: string;
  /** In time order. */
  trips: Trip[];
}

/** What the airline's profile asks of a roster, already scaled to 28 days. */
export interface RosterTargets {
  creditMinutes: { min: number; target: number; max: number };
  /** Least credit for each duty of a trip, averaged over the trip. */
  averageDailyGuaranteeMinutes: number;
  daysOff: { min: number; max: number };
  minDaysOffBetweenTrips: number;
  /** Minutes after midnight at base. A report before this is early. */
  earlyReportBefore: number;
  /** What each seniority leans towards. Aims, not limits. */
  seniority: Record<Seniority, { weekendDaysOffShare: number; earlyReportShare: number }>;
}
