import { toLocal, toMinute } from "./clock.ts";
import { findTrip, prepareTripSearch, type TripStyle } from "./find-trip.ts";
import { createRandom, weightedOrder, type Random } from "./random.ts";
import { busiestWindow, longestRestBefore, type Period } from "./rolling.ts";
import { ROSTER_DAYS, type Roster, type RosterTargets, type Seniority } from "./roster.ts";
import type { RuleSetLimits } from "./rule-set.ts";
import { tripCredit } from "./summarise-roster.ts";
import type { WeeklyLeg } from "./timetable.ts";
import type { Base, DutyTimes, Trip } from "./trip.ts";

/** Everything the generator may use. It never looks anywhere else. */
export interface RosterInput {
  seed: number;
  seniority: Seniority;
  base: Base;
  /** One family's legs. */
  legs: readonly WeeklyLeg[];
  /** The Monday the roster starts on. The week's timetable repeats from there. */
  firstMonday: string;
  limits: RuleSetLimits;
  dutyTimes: DutyTimes;
  style: TripStyle;
  targets: RosterTargets;
}

/** How hard to look. More of any gives a closer match to the targets and takes longer. */
const PLANS_DRAWN = 300;
const PLANS_FILLED = 6;
const MAX_PLANS_FILLED = 60;
const TRIPS_PER_SLOT = 3;
const MIXES_PER_PLAN = 60;

/** A stretch of days to fill with one trip. */
interface Slot {
  day: number;
  length: number;
}

interface Candidate {
  trip: Trip;
  flights: Period[];
  /** Report until parked. */
  dutyPeriods: Period[];
  /** Report until released. */
  onDuty: Period[];
  credit: number;
  early: number;
}

/**
 * A random legal roster, or undefined if none was found. The same input always gives the same roster.
 *
 * It first draws many plans of which days are worked and keeps those with the best weekends for the
 * seniority. It then finds a few real trips for each stretch of work, and picks the legal mix closest to
 * the credit and early reports asked for.
 */
export function generateRoster(input: RosterInput): Roster | undefined {
  const { base, limits, targets, firstMonday } = input;
  const random = createRandom(input.seed);
  const { dutyTimes, style } = input;
  const search = prepareTripSearch({ base, limits, dutyTimes, style }, input.legs, firstMonday, ROSTER_DAYS);
  const aims = targets.seniority[input.seniority];

  const found = new Map<string, Candidate[]>();
  const candidatesFor = ({ day, length }: Slot): Candidate[] => {
    const key = `${String(day)} ${String(length)}`;
    const known = found.get(key);
    if (known) return known;
    const candidates: Candidate[] = [];
    for (let i = 0; i < TRIPS_PER_SLOT; i++) {
      const trip = findTrip(search, day, length, random);
      if (!trip) break;
      candidates.push(toCandidate(trip, base, targets));
    }
    found.set(key, candidates);
    return candidates;
  };

  // Small networks cannot make every length, and a plan that asks for one is wasted.
  const lengthWeights = style.lengthWeights.filter(
    ({ days, weight }) => weight > 0 && [0, 2, 4].some((day) => candidatesFor({ day, length: days }).length > 0),
  );
  if (lengthWeights.length === 0) return undefined;

  const plans = Array.from({ length: PLANS_DRAWN }, () => drawPlan(lengthWeights, targets, random))
    .filter((plan) => plan !== undefined)
    .map((plan) => ({ plan, miss: Math.abs(weekendShareOff(plan) - aims.weekendDaysOffShare) }))
    .sort((a, b) => a.miss - b.miss)
    .slice(0, MAX_PLANS_FILLED);

  let best: { mix: Candidate[]; miss: number } | undefined;
  for (const [index, { plan, miss: weekendMiss }] of plans.entries()) {
    if (index >= PLANS_FILLED && best) break;
    const choices = plan.map(candidatesFor);
    if (choices.some((c) => c.length === 0)) continue;

    for (let i = 0; i < MIXES_PER_PLAN; i++) {
      const mix = choices.flatMap((c) => c[Math.floor(random.next() * c.length)] ?? []);
      const credit = sum(mix, (c) => c.credit);
      if (credit < targets.creditMinutes.min || credit > targets.creditMinutes.max) continue;
      const earlyShare = sum(mix, (c) => c.early) / sum(mix, (c) => c.onDuty.length);
      const miss =
        weekendMiss +
        Math.abs(earlyShare - aims.earlyReportShare) +
        Math.abs(credit - targets.creditMinutes.target) / targets.creditMinutes.target;
      if ((!best || miss < best.miss) && withinRollingLimits(mix, limits)) best = { mix, miss };
    }
  }
  return best && { firstDate: firstMonday, trips: best.mix.map((c) => c.trip) };
}

/** Random stretches of work with random gaps, or undefined if the lengths drawn do not fit. */
function drawPlan(
  lengthWeights: TripStyle["lengthWeights"],
  { daysOff, minDaysOffBetweenTrips: gap }: RosterTargets,
  random: Random,
): Slot[] | undefined {
  const off = daysOff.min + Math.floor(random.next() * (daysOff.max - daysOff.min + 1));
  const weights = lengthWeights.map(({ days, weight }) => ({ item: days, weight }));
  const lengths: number[] = [];
  let left = ROSTER_DAYS - off;
  while (left > 0) {
    const length = weightedOrder(weights.filter((w) => w.item <= left), random)[0];
    if (length === undefined) return undefined;
    lengths.push(length);
    left -= length;
  }
  const spare = off - gap * (lengths.length - 1);
  if (spare < 0) return undefined;

  // One gap before each trip and one after the last. Every spare day off lands in a random one.
  const gaps = Array.from({ length: lengths.length + 1 }, (_, i) => (i === 0 || i === lengths.length ? 0 : gap));
  for (let i = 0; i < spare; i++) {
    const at = Math.floor(random.next() * gaps.length);
    gaps[at] = (gaps[at] ?? 0) + 1;
  }
  let day = 0;
  return lengths.map((length, i) => {
    day += gaps[i] ?? 0;
    const slot = { day, length };
    day += length;
    return slot;
  });
}

function weekendShareOff(plan: readonly Slot[]): number {
  let weekendDays = 0;
  let worked = 0;
  for (let day = 0; day < ROSTER_DAYS; day++) {
    if (day % 7 < 5) continue;
    weekendDays += 1;
    if (plan.some((s) => day >= s.day && day < s.day + s.length)) worked += 1;
  }
  return 1 - worked / weekendDays;
}

function toCandidate(trip: Trip, base: Base, targets: RosterTargets): Candidate {
  const flights = trip.duties.flatMap((d) =>
    d.legs.map((l) => ({ start: toMinute(l.departure), end: toMinute(l.arrival) })),
  );
  const onDuty = trip.duties.map((d) => ({ start: toMinute(d.report), end: toMinute(d.release) }));
  return {
    trip,
    flights,
    onDuty,
    dutyPeriods: trip.duties.map((d) => ({
      start: toMinute(d.report),
      end: toMinute(d.legs.at(-1)?.arrival ?? d.release),
    })),
    credit: tripCredit(trip, sum(flights, (f) => f.end - f.start), targets.averageDailyGuaranteeMinutes),
    early: onDuty.filter((d) => toLocal(d.start, base.timeZone).minuteOfDay < targets.earlyReportBefore).length,
  };
}

/** The limits that reach across trips. Each trip already keeps to the daily ones. */
function withinRollingLimits(mix: readonly Candidate[], limits: RuleSetLimits): boolean {
  const flights = mix.flatMap((c) => c.flights);
  const dutyPeriods = mix.flatMap((c) => c.dutyPeriods);
  const onDuty = mix.flatMap((c) => c.onDuty);
  const { weeklyRest } = limits;
  return (
    limits.cumulativeFlightTime.every((l) => busiestWindow(flights, l.windowHours * 60) <= l.maxMinutes) &&
    limits.cumulativeDutyPeriod.every((l) => busiestWindow(dutyPeriods, l.windowHours * 60) <= l.maxMinutes) &&
    onDuty.every(
      (duty, i) =>
        (i === 0 || duty.start - (onDuty[i - 1]?.end ?? 0) >= limits.minRestMinutes) &&
        longestRestBefore(onDuty, i, weeklyRest.windowHours * 60) >= weeklyRest.minMinutes,
    )
  );
}

function sum<T>(items: readonly T[], value: (item: T) => number): number {
  return items.reduce((total, item) => total + value(item), 0);
}
