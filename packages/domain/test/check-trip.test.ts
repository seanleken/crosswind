import { describe, expect, it } from "vitest";
import { checkTrip, type Airport, type Duty, type Trip, type TripLeg, type TripRule } from "../src/index.ts";
import { airports, dutyTimes, hub, limits, pair } from "./fixtures.ts";

const { HUB, MID, STH, TWO } = airports;
const rules = { limits, dutyTimes, base: hub, familyId: "a320" };

/** Times are UTC. The hub is five hours behind in December, so 12:00 is 07:00 at base. */
const at = (day: number, time: string) => `2026-12-${String(day).padStart(2, "0")}T${time}:00Z`;
const leg = (origin: Airport, destination: Airport, departure: string, arrival: string): TripLeg => ({
  flightNumber: "EX1",
  origin,
  destination,
  departure,
  arrival,
  familyId: "a320",
  aircraftType: "A320",
});
const duty = (report: string, release: string, ...legs: TripLeg[]): Duty => ({ report, release, legs });
const rulesBroken = (trip: Trip, using = rules): TripRule[] => {
  const result = checkTrip(trip, using);
  return result.legal ? [] : result.violations.map((v) => v.rule);
};

const out = duty(at(7, "12:00"), at(7, "18:30"), leg(HUB, MID, at(7, "13:00"), at(7, "15:00")), leg(MID, STH, at(7, "16:00"), at(7, "18:00")));
const home = duty(at(8, "12:00"), at(8, "18:30"), leg(STH, MID, at(8, "13:00"), at(8, "15:00")), leg(MID, HUB, at(8, "16:00"), at(8, "18:00")));

describe("trip checker", () => {
  it("accepts a legal trip", () => {
    expect(checkTrip({ duties: [out, home] }, rules)).toEqual({ legal: true });
  });

  it.each<[string, TripRule, Trip]>([
    ["no duties", "empty-trip", { duties: [] }],
    ["a duty with no legs", "empty-trip", { duties: [out, { ...home, legs: [] }] }],
    ["a start away from base", "starts-away-from-base", { duties: [duty(at(7, "12:00"), at(7, "18:30"), leg(MID, STH, at(7, "13:00"), at(7, "15:00")), leg(STH, MID, at(7, "16:00"), at(7, "18:00")))] }],
    ["an end away from base", "ends-away-from-start", { duties: [out] }],
    ["a gap in the chain within a duty", "broken-chain", { duties: [duty(at(7, "12:00"), at(7, "18:30"), leg(HUB, MID, at(7, "13:00"), at(7, "15:00")), leg(STH, HUB, at(7, "16:00"), at(7, "18:00")))] }],
    ["a gap in the chain overnight", "broken-chain", { duties: [out, duty(at(8, "12:00"), at(8, "15:30"), leg(MID, HUB, at(8, "13:00"), at(8, "15:00")))] }],
    ["a turnaround one minute short", "short-turnaround", { duties: [duty(at(7, "12:00"), at(7, "18:04"), leg(HUB, MID, at(7, "13:00"), at(7, "15:00")), leg(MID, HUB, at(7, "15:34"), at(7, "17:34")))] }],
    ["another family", "wrong-family", { duties: [out, { ...home, legs: home.legs.map((l) => ({ ...l, familyId: "b737" })) }] }],
    ["a late report", "wrong-report-time", { duties: [{ ...out, report: at(7, "12:01") }, home] }],
    ["an early release", "wrong-release-time", { duties: [{ ...out, release: at(7, "18:29") }, home] }],
    ["rest one minute short", "short-rest", { duties: [duty(at(7, "18:01"), at(8, "02:01"), leg(HUB, STH, at(7, "19:01"), at(8, "01:31"))), home] }],
    ["an arrival before departure", "impossible-times", { duties: [duty(at(7, "12:00"), at(7, "13:20"), leg(HUB, HUB, at(7, "13:00"), at(7, "12:50")))] }],
    // Report 07:00 at base with 2 legs allows 14 hours: 12:00 to 02:00.
    ["a duty one minute too long", "duty-too-long", { duties: [duty(at(7, "12:00"), at(8, "02:31"), leg(HUB, MID, at(7, "13:00"), at(7, "15:00")), leg(MID, HUB, at(8, "00:01"), at(8, "02:01")))] }],
    // Report 07:00 at base allows 9 hours of flying.
    ["one minute too much flying", "flight-time-too-long", { duties: [duty(at(7, "12:00"), at(7, "23:31"), leg(HUB, MID, at(7, "13:00"), at(7, "17:30")), leg(MID, HUB, at(7, "18:30"), at(7, "23:01")))] }],
  ])("rejects %s", (_name, rule, trip) => {
    expect(rulesBroken(trip)).toContain(rule);
  });

  it("allows each limit exactly", () => {
    const fullDuty = duty(at(7, "12:00"), at(8, "02:30"), leg(HUB, MID, at(7, "13:00"), at(7, "15:00")), leg(MID, HUB, at(8, "00:00"), at(8, "02:00")));
    expect(rulesBroken({ duties: [fullDuty] })).toEqual([]);
    const fullFlying = duty(at(7, "12:00"), at(7, "23:30"), leg(HUB, MID, at(7, "13:00"), at(7, "17:30")), leg(MID, HUB, at(7, "18:30"), at(7, "23:00")));
    expect(rulesBroken({ duties: [fullFlying] })).toEqual([]);
    const fullRest = duty(at(7, "18:00"), at(8, "02:00"), leg(HUB, STH, at(7, "19:00"), at(8, "01:30")));
    expect(rulesBroken({ duties: [fullRest, home] })).toEqual([]);
  });

  it("reads the limits at base local time: the same duty is too long when it starts before dawn", () => {
    // 04:30 at base with 2 legs allows only 10 hours.
    const early = duty(at(7, "09:30"), at(7, "20:31"), leg(HUB, MID, at(7, "10:30"), at(7, "12:30")), leg(MID, HUB, at(7, "18:01"), at(7, "20:01")));
    expect(rulesBroken({ duties: [early] })).toEqual(["duty-too-long"]);
  });

  it("wants a trip from a two-airport base to end where it began", () => {
    const swap = duty(at(7, "12:00"), at(7, "18:30"), leg(HUB, MID, at(7, "13:00"), at(7, "15:00")), leg(MID, TWO, at(7, "16:00"), at(7, "18:00")));
    expect(rulesBroken({ duties: [swap] }, { ...rules, base: pair })).toEqual(["ends-away-from-start"]);
  });

  it("names every rule broken, and where", () => {
    const result = checkTrip({ duties: [out, { ...home, report: at(8, "12:10"), release: at(8, "19:00") }] }, rules);
    expect(result).toMatchObject({ legal: false, violations: [{ rule: "wrong-report-time", duty: 1 }, { rule: "wrong-release-time", duty: 1 }] });
  });
});
