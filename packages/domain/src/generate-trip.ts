import { daysBetween, fromLocal, toInstant, toLocal, type Minute } from "./clock.ts";
import { maxDutyPeriod, maxFlightTime } from "./limits.ts";
import { createRandom, shuffle, weightedOrder, type Random } from "./random.ts";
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

/** Everything the generator may use. It never looks anywhere else. */
export interface TripInput {
  seed: number;
  base: Base;
  /** One family's legs. */
  legs: readonly WeeklyLeg[];
  /** The Monday the timetable is laid out from. */
  firstMonday: string;
  limits: RuleSetLimits;
  dutyTimes: DutyTimes;
  style: TripStyle;
}

/** Search steps before a start is given up, and starts tried before a length is. */
const MAX_STEPS = 4_000;
const MAX_STARTS = 25;

interface DutyPlan {
  report: Minute;
  flights: Flight[];
}

/** A random legal trip, or undefined if none was found. The same input always gives the same trip. */
export function generateTrip(input: TripInput): Trip | undefined {
  const { base, style, firstMonday, seed } = input;
  const random = createRandom(seed);
  const longest = Math.max(...style.lengthWeights.map((w) => w.days));
  // A trip may start on any day of the first week and run past its end.
  const timetable = expandTimetable(input.legs, firstMonday, 7 + longest);
  const monday = fromLocal(firstMonday, "00:00", base.timeZone);
  const starts = base.airports.flatMap((airport) =>
    departures(timetable, airport, monday, monday + 7 * 24 * 60 - 1),
  );

  const lengths = weightedOrder(style.lengthWeights.map((w) => ({ item: w.days, weight: w.weight })), random);
  for (const days of lengths) {
    for (const start of shuffle(starts, random).slice(0, MAX_STARTS)) {
      const plan = new Search(input, timetable, random, days, start).run();
      if (plan) return toTrip(plan, input.dutyTimes);
    }
  }
  return undefined;
}

/** A depth-first search for one trip of an exact length from one first flight. */
class Search {
  private steps = 0;
  private readonly duties: DutyPlan[] = [];
  private readonly home: string;
  private readonly firstDate: string;
  private readonly input: TripInput;
  private readonly timetable: Timetable;
  private readonly random: Random;
  private readonly days: number;
  private readonly start: Flight;

  constructor(input: TripInput, timetable: Timetable, random: Random, days: number, start: Flight) {
    this.input = input;
    this.timetable = timetable;
    this.random = random;
    this.days = days;
    this.start = start;
    this.home = start.leg.origin.icao;
    this.firstDate = this.localDate(start.departure - input.dutyTimes.reportBeforeDepartureMinutes);
  }

  run(): DutyPlan[] | undefined {
    return this.startDuty(this.start) ? this.duties : undefined;
  }

  private localDate(minute: Minute): string {
    return toLocal(minute, this.input.base.timeZone).date;
  }

  /** Which day of the trip a moment falls on, counting from 1, at base. */
  private dayOf(minute: Minute): number {
    return daysBetween(this.firstDate, this.localDate(minute)) + 1;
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
      this.timetable,
      from.leg.destination.icao,
      from.arrival + dutyTimes.minTurnaroundMinutes,
      from.arrival + style.maxSitMinutes,
    );
    const visited = new Set(duty.flights.map((f) => f.leg.destination.icao));
    // Somewhere new first, so a duty does not shuttle between two airports when it has a choice.
    const order = shuffle(options, this.random).sort(
      (a, b) => Number(visited.has(a.leg.destination.icao)) - Number(visited.has(b.leg.destination.icao)),
    );
    return order.some((next) => this.addLeg(duty, next, legs, reportTime));
  }

  private endDuty(last: Flight): boolean {
    const { base, dutyTimes, limits, style } = this.input;
    const airport = last.leg.destination.icao;
    const release = last.arrival + dutyTimes.releaseAfterArrivalMinutes;
    const day = this.dayOf(release);
    if (day > this.days) return false;
    if (airport === this.home) return day === this.days;
    // No nights in a hotel at base, and none on the last day.
    if (day === this.days || base.airports.includes(airport)) return false;

    const report = dutyTimes.reportBeforeDepartureMinutes;
    const options = departures(
      this.timetable,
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
