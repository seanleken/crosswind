import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { formatDuration, formatLocal, formatZulu, weekdayAt } from "../src/index.ts";

describe("time formatting", () => {
  it("shows UTC as four digits with a Z", () => {
    expect(formatZulu("2026-12-31T10:55:00Z")).toBe("1055Z");
    expect(formatZulu("2026-12-31T05:55:00-05:00")).toBe("1055Z");
  });

  it("shows local time with an L and the airport, across daylight saving", () => {
    expect(formatLocal("2026-12-31T10:55:00Z", "America/New_York", "ATL")).toBe("0555L ATL");
    expect(formatLocal("2026-07-01T10:55:00Z", "America/New_York", "ATL")).toBe("0655L ATL");
  });

  it("gives the weekday where asked, which can differ from UTC", () => {
    expect(weekdayAt("2026-12-09T01:30:00Z", "UTC")).toBe(3);
    expect(weekdayAt("2026-12-09T01:30:00Z", "America/Los_Angeles")).toBe(2);
  });

  it("shows durations as hours and minutes", () => {
    expect(formatDuration(465)).toBe("07:45");
    expect(formatDuration(6000)).toBe("100:00");
  });

  it("rejects bad input", () => {
    expect(() => formatZulu("yesterday")).toThrow(RangeError);
    expect(() => formatLocal("2026-12-31T10:55:00Z", "Mars/Base", "ATL")).toThrow(RangeError);
    expect(() => formatDuration(-1)).toThrow(RangeError);
    expect(() => formatDuration(1.5)).toThrow(RangeError);
  });

  it("round-trips every duration", async () => {
    await fc.assert(
      fc.property(fc.nat({ max: 100_000 }), (minutes) => {
        const [h, m] = formatDuration(minutes).split(":").map(Number);
        expect((h ?? NaN) * 60 + (m ?? NaN)).toBe(minutes);
        expect(m).toBeLessThan(60);
      }),
    );
  });
});
