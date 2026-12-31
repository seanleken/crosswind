import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { fromLocal, localClock } from "../src/clock.ts";

describe("local clock", () => {
  it.each(["2026-12-07", "2026-11-01", "2026-03-08", "2026-10-25"])("agrees with Luxon on %s", async (date) => {
    await fc.assert(
      fc.property(
        fc.constantFrom("America/New_York", "America/Phoenix", "Europe/Amsterdam", "Asia/Kolkata"),
        fc.nat({ max: 1439 }),
        (zone, minute) => {
          const time = `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
          expect(localClock(date, zone)(time)).toBe(fromLocal(date, time, zone));
        },
      ),
    );
  });
});
