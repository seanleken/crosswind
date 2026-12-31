import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { checkTrip, summariseTrip, type Base, type WeeklyLeg } from "../src/index.ts";
import { addDays, toLocal, toMinute } from "../src/clock.ts";
import { findTrip, prepareTripSearch } from "../src/find-trip.ts";
import { createRandom } from "../src/random.ts";
import { dutyTimes, hub, limits, network, pair, style, west } from "./fixtures.ts";

const search = (base: Base, monday = "2026-12-07", legs: WeeklyLeg[] = network) =>
  prepareTripSearch({ base, limits, dutyTimes, style }, legs, monday, 14);

describe("trip search", () => {
  it("finds 1,000 trips of the day and length asked for, with no violations", async () => {
    const searches = [hub, pair, west].map((base) => search(base));
    let found = 0;
    await fc.assert(
      fc.property(
        fc.nat({ max: 0xffffffff }),
        fc.constantFrom(...searches),
        fc.nat({ max: 6 }),
        fc.integer({ min: 1, max: 5 }),
        (seed, input, day, length) => {
          const date = addDays("2026-12-07", day);
          const trip = findTrip(input, day, length, createRandom(seed));
          if (!trip) return;
          found += 1;
          expect(checkTrip(trip, { ...input, familyId: "a320" })).toEqual({ legal: true });
          expect(summariseTrip(trip, input.base).days).toBe(length);
          expect(toLocal(toMinute(trip.duties[0]?.report ?? ""), input.base.timeZone).date).toBe(date);
          for (const duty of trip.duties) {
            expect(duty.legs.length).toBeGreaterThanOrEqual(2);
            expect(duty.legs.length).toBeLessThanOrEqual(4);
          }
        },
      ),
      { numRuns: 1300 },
    );
    expect(found).toBeGreaterThanOrEqual(1000);
  });

  it("finds nothing when there is no way back", () => {
    const oneWay = network.filter((l) => l.destination.icao !== "XHUB");
    expect(findTrip(search(hub, "2026-12-07", oneWay), 0, 2, createRandom(1))).toBeUndefined();
  });

  it("stays legal across a clock change", () => {
    // Clocks go back in the United States on 1 November 2026.
    const input = search(hub, "2026-10-26");
    let found = 0;
    for (let seed = 0; seed < 100; seed++) {
      const trip = findTrip(input, 4, 4, createRandom(seed));
      if (!trip) continue;
      found += 1;
      expect(checkTrip(trip, { ...input, familyId: "a320" })).toEqual({ legal: true });
    }
    expect(found).toBeGreaterThan(50);
  });
});
