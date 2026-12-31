import { describe, expect, it } from "vitest";
import { fetchConfig, fetchWeek, type FetchOptions } from "./fetch.ts";

const config = { ...fetchConfig, pauseMs: 0 };

/** A stand-in for the API that records each request and fails from the given one on. */
function fakeApi(failFrom = Infinity) {
  const calls: { url: string; headers: Headers }[] = [];
  const request: typeof fetch = (input, init) => {
    calls.push({ url: input as string, headers: new Headers(init?.headers) });
    if (calls.length >= failFrom) return Promise.resolve(new Response("no", { status: 503 }));
    return Promise.resolve(Response.json({ departures: [], arrivals: [] }));
  };
  return { calls, request };
}

const options = (extra: Partial<FetchOptions>): FetchOptions => ({
  airlineIcao: "EXA",
  weekStart: "2026-10-05",
  airports: ["AAAA"],
  apiKey: "test-key",
  config,
  ...extra,
});

describe("schedule fetch", () => {
  it("covers seven days in 12-hour windows with the planned settings", async () => {
    const { calls, request } = fakeApi();
    const result = await fetchWeek(options({ request }));
    expect(calls).toHaveLength(14);
    expect(calls[0]?.url).toBe(
      "https://api.aerodatabox.com/flights/airports/icao/AAAA/2026-10-05T00:00/2026-10-05T11:59" +
        "?direction=Both&withLeg=true&withCodeshared=false&withCargo=false&withPrivate=false&withCancelled=true",
    );
    expect(calls[13]?.url).toContain("/2026-10-11T12:00/2026-10-11T23:59");
    expect(calls[0]?.headers.get("X-Api-Key")).toBe("test-key");
    expect(result).toMatchObject({ unitsUsed: 28, remaining: 0 });
    expect(JSON.stringify(result.file)).not.toContain("test-key");
  });

  it("keeps what it has when a request fails, and pays only for the rest next time", async () => {
    const failed = await fetchWeek(options({ request: fakeApi(4).request }));
    expect(failed.error?.message).toMatch(/503/);
    expect(failed).toMatchObject({ unitsUsed: 8, remaining: 11 });

    const { calls, request } = fakeApi();
    const resumed = await fetchWeek(options({ request, previous: failed.file }));
    expect(calls).toHaveLength(11);
    expect(resumed.file.responses).toHaveLength(14);
  });

  it("forgets a code the source refused, and keeps the airports it paid for", async () => {
    const only = (...known: string[]): typeof fetch => (input) =>
      Promise.resolve(
        known.some((a) => (input as string).includes(`/${a}/`)) ? Response.json({}) : new Response("no", { status: 404 }),
      );
    const failed = await fetchWeek(options({ airports: ["AAAA", "XXXX"], request: only("AAAA", "BBBB") }));
    expect(failed.error?.message).toMatch(/XXXX/);
    const fixed = await fetchWeek(options({ airports: ["BBBB"], request: only("BBBB"), previous: failed.file }));
    expect(fixed).toMatchObject({ unitsUsed: 28, remaining: 0, file: { airports: ["AAAA", "BBBB"] } });
  });

  it("refuses a malformed code before sending anything", async () => {
    const { calls, request } = fakeApi();
    await expect(fetchWeek(options({ request, airports: ["AAAA", "ATL"] }))).rejects.toThrow(/ICAO airport codes: ATL/);
    expect(calls).toHaveLength(0);
  });

  it("stops at the request limit", async () => {
    const { calls, request } = fakeApi();
    expect((await fetchWeek(options({ request, maxRequests: 1 }))).remaining).toBe(13);
    expect(calls).toHaveLength(1);
  });

  it("refuses to go over the unit budget, before sending anything", async () => {
    const { calls, request } = fakeApi();
    await expect(fetchWeek(options({ request, config: { ...config, unitBudget: 27 } }))).rejects.toThrow(/budget/);
    expect(calls).toHaveLength(0);
  });

  it("wants a Monday", async () => {
    await expect(fetchWeek(options({ weekStart: "2026-10-06" }))).rejects.toThrow(/not a Monday/);
  });
});
