import { datesFrom, fromLocal, toInstant, toLocal, type Minute } from "./clock.ts";
import { maxDutyPeriod, maxFlightTime } from "./limits.ts";
import { shuffle, type Random } from "./random.ts";
import type { RuleSetLimits } from "./rule-set.ts";
import { departures, expandTimetable, type Flight, type Timetable, type WeeklyLeg } from "./timetable.ts";
import type { Base, DutyTimes, Trip } from "./trip.ts";

export interface TripStyle {
  /** How likely each length is, in calendar days at base. Lengths not listed are never made. */
  lengthWeights: { days: number; weight: number }[];
  legsPerDutyDay: [min: number, max: number];
  /** Longest wait between two legs of a duty. */
  maxSitMinutes: number;
  /** Longest stop between two duties, release to report. */
  maxLayoverMinutes: number;
}

export interface TripSearchInput {
  base: Base;
  limits: RuleSetLimits;
  dutyTimes: DutyTimes;
  style: TripStyle;
  timetable: Timetable;
  /** For each airport in the base, the airports with a flight to it. */
  waysHome: ReadonlyMap<string, ReadonlySet<string>>;
  /** Midnight at base for each day covered, worked out once because the conversion is slow. */
  midnights: readonly Minute[];
}

/** Lays the weekly legs out over the given days, ready to search. */
export function prepareTripSearch(
  settings: Omit<TripSearchInput, "timetable" | "waysHome" | "midnights">,
  legs: readonly WeeklyLeg[],
  firstDate: string,
  days: number,
): TripSearchInput {
  return {
    ...settings,
    timetable: expandTimetable(legs, firstDate, days),
    // One more, to close the last day.
    midnights: datesFrom(firstDate, days + 1).map(({ date }) => fromLocal(date, "00:00", settings.base.timeZone)),
    waysHome: new Map(
      settings.base.airports.map((home) => [
        home,
        new Set(legs.filter((l) => l.destination.icao === home).map((l) => l.origin.icao)),
      ]),
    ),
  };
}

/** Search steps before a start is given up, and starts tried before a day is. */
const MAX_STEPS = 1_000;
const MAX_STARTS = 12;

interface DutyPlan {
  report: Minute;
  flights: Flight[];
}

/**
 * A random legal trip that reports on day `firstDay` at base, counting from 0, and covers exactly `days`
 * calendar days. Undefined if none was found.
 */
export function findTrip(input: TripSearchInput, firstDay: number, days: number, random: Random): Trip | undefined {
  const { base, dutyTimes, timetable, midnights } = input;
  const midnight = midnights[firstDay];
  const nextMidnight = midnights[firstDay + 1];
  // The whole trip has to fit in the days covered.
  if (midnight === undefined || nextMidnight === undefined || firstDay + days >= midnights.length) return undefined;
  const report = dutyTimes.reportBeforeDepartureMinutes;
  const starts = base.airports.flatMap((airport) =>
    departures(timetable, airport, midnight + report, nextMidnight + report - 1),
  );
  for (const start of shuffle(starts, random).slice(0, MAX_STARTS)) {
    const plan = new Search(input, random, firstDay + days - 1, start).run();
    if (plan) return toTrip(plan, dutyTimes);
  }
  return undefined;
}

/** A depth-first search for one trip of an exact length from one first flight. */
class Search {
  private steps = 0;
  private readonly duties: DutyPlan[] = [];
  private readonly home: string;
  /** When the trip's last day begins and ends. */
  private readonly lastDayStart: Minute;
  private readonly lastDayEnd: Minute;
  private readonly input: TripSearchInput;
  private readonly random: Random;
  private readonly start: Flight;

  constructor(input: TripSearchInput, random: Random, lastDay: number, start: Flight) {
    this.input = input;
    this.random = random;
    this.start = start;
    this.home = start.leg.origin.icao;
    this.lastDayStart = input.midnights[lastDay] ?? 0;
    this.lastDayEnd = input.midnights[lastDay + 1] ?? 0;
  }

  run(): DutyPlan[] | undefined {
    return this.startDuty(this.start) ? this.duties : undefined;
  }

  private startDuty(flight: Flight): boolean {
    const report = flight.departure - this.input.dutyTimes.reportBeforeDepartureMinutes;
    const duty: DutyPlan = { report, flights: [] };
    this.duties.push(duty);
    const [min, max] = this.input.style.legsPerDutyDay;
    const counts = shuffle(Array.from({ length: max - min + 1 }, (_, i) => min + i), this.random);
    const reportTime = toLocal(report, this.input.base.timeZone).minuteOfDay;
    for (const count of counts) {
      if (this.addLeg(duty, flight, count, reportTime)) return true;
    }
    this.duties.pop();
    return false;
  }

  private addLeg(duty: DutyPlan, flight: Flight, legs: number, reportTime: number): boolean {
    this.steps += 1;
    if (this.steps > MAX_STEPS) return false;

    const { limits } = this.input;
    const flying = duty.flights.reduce((sum, f) => sum + f.arrival - f.departure, flight.arrival - flight.departure);
    if (flight.arrival - duty.report > maxDutyPeriod(limits, reportTime, legs)) return false;
    if (flying > maxFlightTime(limits, reportTime)) return false;

    duty.flights.push(flight);
    if (duty.flights.length === legs ? this.endDuty(flight) : this.continueDuty(duty, flight, legs, reportTime)) {
      return true;
    }
    duty.flights.pop();
    return false;
  }

  private continueDuty(duty: DutyPlan, from: Flight, legs: number, reportTime: number): boolean {
    const { dutyTimes, style } = this.input;
    const options = departures(
      this.input.timetable,
      from.leg.destination.icao,
      from.arrival + dutyTimes.minTurnaroundMinutes,
      from.arrival + style.maxSitMinutes,
    ).filter((next) => this.canStillGetHome(duty, next, legs));
    const visited = new Set(duty.flights.map((f) => f.leg.destination.icao));
    // Somewhere new first, so a duty does not shuttle between two airports when it has a choice.
    const order = shuffle(options, this.random).sort(
      (a, b) => Number(visited.has(a.leg.destination.icao)) - Number(visited.has(b.leg.destination.icao)),
    );
    return order.some((next) => this.addLeg(duty, next, legs, reportTime));
  }

  /** On the last day the last leg must go home, and the one before must reach an airport with a flight there. */
  private canStillGetHome(duty: DutyPlan, next: Flight, legs: number): boolean {
    if (duty.report < this.lastDayStart) return true;
    const legsAfter = legs - duty.flights.length - 1;
    const airport = next.leg.destination.icao;
    if (legsAfter === 0) return airport === this.home;
    if (legsAfter === 1) return this.input.waysHome.get(this.home)?.has(airport) ?? false;
    return true;
  }

  private endDuty(last: Flight): boolean {
    const { base, dutyTimes, limits, style } = this.input;
    const airport = last.leg.destination.icao;
    const release = last.arrival + dutyTimes.releaseAfterArrivalMinutes;
    if (release >= this.lastDayEnd) return false;
    const isLastDay = release >= this.lastDayStart;
    if (airport === this.home) return isLastDay;
    // No nights in a hotel at base, and none on the last day.
    if (isLastDay || base.airports.includes(airport)) return false;

    const report = dutyTimes.reportBeforeDepartureMinutes;
    const options = departures(
      this.input.timetable,
      airport,
      release + limits.minRestMinutes + report,
      release + style.maxLayoverMinutes + report,
    );
    return shuffle(options, this.random).some((next) => this.startDuty(next));
  }
}

function toTrip(duties: DutyPlan[], times: DutyTimes): Trip {
  return {
    duties: duties.map(({ report, flights }) => ({
      report: toInstant(report),
      release: toInstant((flights.at(-1)?.arrival ?? report) + times.releaseAfterArrivalMinutes),
      legs: flights.map(({ leg, departure, arrival }) => ({
        flightNumber: leg.flightNumber,
        origin: leg.origin,
        destination: leg.destination,
        departure: toInstant(departure),
        arrival: toInstant(arrival),
        familyId: leg.familyId,
        aircraftType: leg.aircraftType,
      })),
    })),
  };
}
