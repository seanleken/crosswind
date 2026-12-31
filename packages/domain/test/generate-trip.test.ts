import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { checkTrip, generateTrip, summariseTrip, type Base, type TripInput } from "../src/index.ts";
import { dutyTimes, hub, limits, network, pair, style, west } from "./fixtures.ts";

const input = (seed: number, base: Base = hub): TripInput => ({
  seed,
  base,
  legs: network,
  firstMonday: "2026-12-07",
  limits,
  dutyTimes,
  style,
});
const seeds = fc.nat({ max: 0xffffffff });

describe("trip generator", () => {
  it("makes 1,000 trips across seeds and bases with no violations", async () => {
    const lengths = new Map<number, number>();
    await fc.assert(
      fc.property(seeds, fc.constantFrom(hub, pair, west), (seed, base) => {
        const trip = generateTrip(input(seed, base));
        if (!trip) throw new Error("No trip found");
        expect(checkTrip(trip, { limits, dutyTimes, base, familyId: "a320" })).toEqual({ legal: true });

        const { days } = summariseTrip(trip, base);
        lengths.set(days, (lengths.get(days) ?? 0) + 1);
        expect(days).toBeLessThanOrEqual(4);
        for (const duty of trip.duties) {
          expect(duty.legs.length).toBeGreaterThanOrEqual(2);
          expect(duty.legs.length).toBeLessThanOrEqual(4);
        }
      }),
      { numRuns: 1000 },
    );
    expect([...lengths.keys()].sort()).toEqual([1, 2, 3, 4]);
  });

  it("gives the same trip for the same input, whatever order the legs come in", async () => {
    await fc.assert(
      fc.property(seeds, (seed) => {
        const trip = generateTrip(input(seed));
        expect(generateTrip(input(seed))).toEqual(trip);
        expect(generateTrip({ ...input(seed), legs: network.toReversed() })).toEqual(trip);
      }),
      { numRuns: 50 },
    );
  });

  it("varies with the seed", () => {
    const trips = new Set(Array.from({ length: 50 }, (_, seed) => JSON.stringify(generateTrip(input(seed)))));
    expect(trips.size).toBeGreaterThan(45);
  });

  it("finds nothing when no legal trip exists", () => {
    const oneWay = network.filter((l) => l.destination.icao !== "XHUB");
    expect(generateTrip({ ...input(1), legs: oneWay })).toBeUndefined();
    expect(generateTrip({ ...input(1), legs: [] })).toBeUndefined();
  });

  it("stays legal across a clock change", () => {
    // Clocks go back in the United States on 1 November 2026.
    for (let seed = 0; seed < 100; seed++) {
      const trip = generateTrip({ ...input(seed), firstMonday: "2026-10-26" });
      if (!trip) throw new Error("No trip found");
      expect(checkTrip(trip, { limits, dutyTimes, base: hub, familyId: "a320" })).toEqual({ legal: true });
    }
  });
});
