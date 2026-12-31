import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { checkRoster, generateRoster, SENIORITIES, summariseRoster, type Base, type RosterInput, type Seniority } from "../src/index.ts";
import { dutyTimes, limits, network, style, targets } from "./fixtures.ts";

const seeds = fc.nat({ max: 0xffffffff });

export function describeRostersFor(base: Base): void {
  const input = (seed: number, seniority: Seniority): RosterInput => ({
    seed,
    seniority,
    base,
    legs: network,
    firstMonday: "2026-12-07",
    limits,
    dutyTimes,
    style,
    targets,
  });

  describe(`rosters from ${base.code}`, () => {
    it("are legal in 200 of 200", { timeout: 60_000 }, async () => {
      await fc.assert(
        fc.property(seeds, fc.constantFrom(...SENIORITIES), (seed, seniority) => {
          const roster = generateRoster(input(seed, seniority));
          if (!roster) throw new Error("No roster found");
          expect(checkRoster(roster, { limits, dutyTimes, base, familyId: "a320", targets })).toEqual({ legal: true });
        }),
        { numRuns: 200 },
      );
    });

    it("are the same for the same input, whatever order the legs come in", { timeout: 60_000 }, async () => {
      await fc.assert(
        fc.property(seeds, fc.constantFrom(...SENIORITIES), (seed, seniority) => {
          const roster = generateRoster(input(seed, seniority));
          expect(generateRoster(input(seed, seniority))).toEqual(roster);
          expect(generateRoster({ ...input(seed, seniority), legs: network.toReversed() })).toEqual(roster);
        }),
        { numRuns: 15 },
      );
    });

    it("give senior pilots more weekends off and fewer early reports, and vary with the seed", { timeout: 60_000 }, () => {
      const measure = (seniority: Seniority) => {
        let weekendDaysOff = 0;
        let early = 0;
        let duties = 0;
        const different = new Set<string>();
        for (let seed = 0; seed < 200; seed++) {
          const roster = generateRoster(input(seed, seniority));
          if (!roster) throw new Error("No roster found");
          const summary = summariseRoster(roster, base, targets);
          weekendDaysOff += summary.weekendDaysOff;
          early += summary.earlyReports;
          duties += summary.duties;
          different.add(JSON.stringify(roster));
        }
        expect(different.size).toBe(200);
        return { weekendDaysOff: weekendDaysOff / 200, earlyShare: early / duties };
      };
      const junior = measure("junior");
      const senior = measure("senior");
      expect(senior.weekendDaysOff).toBeGreaterThan(junior.weekendDaysOff + 2);
      expect(senior.earlyShare).toBeLessThan(junior.earlyShare - 0.05);
    });

    it("are not made when there is no way back", () => {
      const legs = network.filter((l) => !base.airports.includes(l.destination.icao));
      expect(generateRoster({ ...input(1, "mid"), legs })).toBeUndefined();
      expect(generateRoster({ ...input(1, "mid"), legs: [] })).toBeUndefined();
    });
  });
}
