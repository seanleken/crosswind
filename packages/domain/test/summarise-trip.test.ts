import { expect, it } from "vitest";
import { summariseTrip, type Airport, type TripLeg } from "../src/index.ts";
import { airports, hub } from "./fixtures.ts";

const { HUB, MID } = airports;
const leg = (origin: Airport, destination: Airport, departure: string, arrival: string): TripLeg => ({
  flightNumber: "EX1",
  origin,
  destination,
  departure,
  arrival,
  familyId: "a320",
  aircraftType: null,
});

it("counts days and nights by date at base, so a long layover can be two nights", () => {
  // Monday evening out, a 33-hour stop, home on Wednesday.
  const trip = {
    duties: [
      { report: "2026-12-07T22:00:00Z", release: "2026-12-08T01:30:00Z", legs: [leg(HUB, MID, "2026-12-07T23:00:00Z", "2026-12-08T01:00:00Z")] },
      { report: "2026-12-09T10:30:00Z", release: "2026-12-09T14:00:00Z", legs: [leg(MID, HUB, "2026-12-09T11:30:00Z", "2026-12-09T13:30:00Z")] },
    ],
  };
  expect(summariseTrip(trip, hub)).toEqual({
    days: 3,
    calendar: [{ kind: "flying", duties: [0] }, { kind: "layover", airport: MID }, { kind: "flying", duties: [1] }],
    nightsAway: 2,
    legs: 2,
    blockMinutes: 240,
    dutyMinutes: 360,
    duties: [
      { day: 1, dutyMinutes: 180, blockMinutes: 120, restMinutes: 33 * 60 },
      { day: 3, dutyMinutes: 180, blockMinutes: 120, restMinutes: undefined },
    ],
  });
});

it("marks a last day that only holds a release after midnight as neither a layover nor a duty", () => {
  const trip = {
    duties: [
      { report: "2026-12-08T00:00:00Z", release: "2026-12-08T05:30:00Z", legs: [leg(HUB, MID, "2026-12-08T01:00:00Z", "2026-12-08T02:30:00Z"), leg(MID, HUB, "2026-12-08T03:30:00Z", "2026-12-08T05:00:00Z")] },
    ],
  };
  expect(summariseTrip(trip, hub)).toMatchObject({
    days: 2,
    // Home to bed at half past midnight.
    nightsAway: 0,
    calendar: [{ kind: "flying", duties: [0] }, { kind: "release", duty: 0 }],
  });
});

it("keeps both duties when two report on the same date at base", () => {
  // 01:00 and 22:00 on Monday at the hub, with 13.5 hours of rest between them.
  const trip = {
    duties: [
      { report: "2026-12-07T06:00:00Z", release: "2026-12-07T13:30:00Z", legs: [leg(HUB, MID, "2026-12-07T07:00:00Z", "2026-12-07T13:00:00Z")] },
      { report: "2026-12-08T03:00:00Z", release: "2026-12-08T06:30:00Z", legs: [leg(MID, HUB, "2026-12-08T04:00:00Z", "2026-12-08T06:00:00Z")] },
    ],
  };
  expect(summariseTrip(trip, hub)).toMatchObject({
    legs: 2,
    calendar: [{ kind: "flying", duties: [0, 1] }, { kind: "release", duty: 1 }],
  });
});
