import { describe, expect, it } from "vitest";
import { checkRoster, summariseRoster, type Roster, type RosterRule, type Trip } from "../src/index.ts";
import { airports, dutyTimes, hub, limits, targets } from "./fixtures.ts";

const { HUB, MID } = airports;
const DAY = 24 * 60;
const start = Date.UTC(2026, 11, 7) / 60_000;
const iso = (minute: number) => new Date((start + minute) * 60_000).toISOString().replace(".000", "");

/** Out and back in one duty, reporting on a day of the roster at a UTC hour. The hub is five hours behind. */
const dayTrip = (day: number, block = 200, hour = 15): Trip => {
  const report = day * DAY + hour * 60;
  const out = report + 60;
  const back = out + block + 60;
  const leg = { flightNumber: "EX1", familyId: "a320", aircraftType: null };
  return {
    duties: [
      {
        report: iso(report),
        release: iso(back + block + 30),
        legs: [
          { ...leg, origin: HUB, destination: MID, departure: iso(out), arrival: iso(out + block) },
          { ...leg, origin: MID, destination: HUB, departure: iso(back), arrival: iso(back + block) },
        ],
      },
    ],
  };
};
const roster = (trips: Trip[], firstDate = "2026-12-07"): Roster => ({ firstDate, trips });
const rules = { limits, dutyTimes, base: hub, familyId: "a320", targets };
const broken = (r: Roster, using = rules): RosterRule[] => {
  const result = checkRoster(r, using);
  return result.legal ? [] : result.violations.map((v) => v.rule);
};

/** Eleven days of 400 minutes: 4,400 minutes of credit and 17 days off. */
const legalDays = [0, 1, 2, 7, 8, 9, 14, 15, 16, 21, 22];
const legal = legalDays.map((d) => dayTrip(d));

describe("roster checker", () => {
  it("accepts a legal roster", () => {
    expect(checkRoster(roster(legal), rules)).toEqual({ legal: true });
  });

  it.each<[string, RosterRule, Roster]>([
    ["a start that is not a Monday", "wrong-start-day", roster(legal, "2026-12-06")],
    ["a trip before the roster", "outside-roster", roster([dayTrip(-1), ...legal.slice(1)])],
    ["a trip after the roster", "outside-roster", roster([...legal.slice(1), dayTrip(28)])],
    ["trips that overlap", "trips-overlap", roster([...legal.slice(0, 1), dayTrip(0, 200, 18), ...legal.slice(2)])],
    ["short rest between trips", "short-rest", roster([dayTrip(0, 200, 23), dayTrip(1, 200, 15), ...legal.slice(3)])],
    ["too few days off", "too-few-days-off", roster([0, 1, 2, 3, 7, 8, 9, 10, 14, 15, 16, 17, 21, 22, 23, 24].map((d) => dayTrip(d, 140)))],
    ["too little credit", "credit-out-of-range", roster(legal.slice(0, 5))],
    ["too much credit", "credit-out-of-range", roster([...legal, dayTrip(23), dayTrip(24)])],
    ["a week with no long rest", "no-weekly-rest", roster([0, 1, 2, 3, 4, 5, 6, 7, 14, 15, 21].map((d) => dayTrip(d)))],
    ["an illegal trip", "wrong-family", roster([...legal.slice(0, 10), { duties: dayTrip(22).duties.map((d) => ({ ...d, legs: d.legs.map((l) => ({ ...l, familyId: "b737" })) })) }])],
    ["a trip with no duties", "empty-trip", roster([{ duties: [] }])],
  ])("rejects %s", (_name, rule, r) => {
    expect(broken(r)).toContain(rule);
  });

  it("allows 60 duty hours in 168 and rejects a minute more", () => {
    // Five duties of 12 hours: an hour before departure, two flights, an hour between them.
    const five = (block: number) => [0, 1, 2, 3, 4].map((d) => dayTrip(d, block, 12));
    const relaxed = { ...rules, limits: { ...limits, flightTime: [{ from: 0, to: 1440, maxMinutes: 9999 }] } };
    expect(broken(roster(five(300)), relaxed)).not.toContain("too-much-duty");
    const longer = five(300);
    longer[4] = dayTrip(4, 301, 12);
    expect(broken(roster(longer), relaxed)).toContain("too-much-duty");
  });

  it("allows 100 flying hours in 672 and rejects more", () => {
    const spread = [0, 1, 2, 7, 8, 9, 14, 15, 16, 21, 22, 23].map((d) => dayTrip(d, 250));
    expect(broken(roster(spread))).not.toContain("too-much-flying");
    const more = spread.map((_, i) => dayTrip([0, 1, 2, 7, 8, 9, 14, 15, 16, 21, 22, 23][i] ?? 0, 251));
    expect(broken(roster(more))).toContain("too-much-flying");
  });
});

describe("roster summary", () => {
  it("marks all 28 days and adds up the totals", () => {
    const summary = summariseRoster(roster(legal), hub, targets);
    expect(summary.days).toHaveLength(28);
    expect(summary.days[0]).toEqual({ date: "2026-12-07", weekday: 1, kind: "flying", trip: 0, tripDay: 1, duties: [0] });
    expect(summary.days[27]).toEqual({ date: "2027-01-03", weekday: 7, kind: "off" });
    expect(summary).toMatchObject({ blockMinutes: 4400, creditMinutes: 4400, dutyMinutes: 5720, legs: 22, daysOff: 17, nightsAway: 0, weekendDaysOff: 8, earlyReports: 0 });
  });

  it("credits a short duty with the guarantee", () => {
    expect(summariseRoster(roster([dayTrip(0, 100)]), hub, targets)).toMatchObject({ blockMinutes: 200, creditMinutes: 315 });
  });
});
