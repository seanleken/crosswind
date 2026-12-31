import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { busiestWindow, longestRestBefore, type Period } from "../src/rolling.ts";

/** Periods in order that never overlap. */
const periods = fc
  .array(fc.record({ gap: fc.nat({ max: 30 }), length: fc.integer({ min: 1, max: 20 }) }), { minLength: 1, maxLength: 8 })
  .map((parts) => {
    let at = 0;
    return parts.map(({ gap, length }): Period => {
      const start = at + gap;
      at = start + length;
      return { start, end: at };
    });
  });
const covers = (all: Period[], minute: number) => all.some((p) => minute >= p.start && minute < p.end);

describe("rolling windows", () => {
  it("finds the busiest window, as counting every minute does", async () => {
    await fc.assert(
      fc.property(periods, fc.integer({ min: 1, max: 100 }), (all, window) => {
        const end = all.at(-1)?.end ?? 0;
        let most = 0;
        for (let from = -window; from <= end; from++) {
          let busy = 0;
          for (let m = from; m < from + window; m++) if (covers(all, m)) busy += 1;
          most = Math.max(most, busy);
        }
        expect(busiestWindow(all, window)).toBe(most);
      }),
    );
  });

  it("finds the longest rest before a duty, as counting every minute does", async () => {
    await fc.assert(
      fc.property(periods, fc.integer({ min: 1, max: 100 }), (all, window) => {
        const index = all.length - 1;
        const report = all[index]?.start ?? 0;
        let longest = 0;
        let run = 0;
        for (let m = report - window; m < report; m++) {
          run = covers(all, m) ? 0 : run + 1;
          longest = Math.max(longest, run);
        }
        expect(longestRestBefore(all, index, window)).toBe(longest);
      }),
    );
  });
});
