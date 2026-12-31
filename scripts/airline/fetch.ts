import { planWindows, SOURCE, windowKey, type FetchFile, type Window } from "./aerodatabox.ts";

export const fetchConfig = {
  baseUrl: "https://api.aerodatabox.com",
  /** The airport flights endpoint is Tier 2, which costs 2 units a request. */
  unitsPerRequest: 2,
  /** One run never spends more than this. A week of Delta's 8 base airports is 224. */
  unitBudget: 500,
  /** The Starter plan allows 5 requests a second. */
  pauseMs: 300,
};

const settings = new URLSearchParams({
  direction: "Both",
  withLeg: "true",
  withCodeshared: "false",
  withCargo: "false",
  withPrivate: "false",
  withCancelled: "true",
});

export interface FetchOptions {
  airlineIcao: string;
  weekStart: string;
  airports: string[];
  apiKey: string;
  /** An unfinished file from an earlier run. Its responses are kept, not paid for again. */
  previous?: FetchFile | undefined;
  /** Stop after this many requests. */
  maxRequests?: number | undefined;
  config?: typeof fetchConfig;
  request?: typeof fetch;
  onProgress?: (window: Window, done: number, total: number) => void;
}

export interface FetchResult {
  file: FetchFile;
  unitsUsed: number;
  remaining: number;
  /** Set when a request failed. The file still holds everything fetched before it. */
  error?: Error;
}

export async function fetchWeek(options: FetchOptions): Promise<FetchResult> {
  const { airlineIcao, weekStart, airports, apiKey, previous, maxRequests = Infinity, onProgress } = options;
  const { config = fetchConfig, request = fetch } = options;

  if (previous && (previous.airlineIcao !== airlineIcao || previous.weekStart !== weekStart)) {
    throw new Error("The existing file is for another airline or week.");
  }
  // Checked here because a wrong code costs a request and stops the run.
  const malformed = airports.filter((a) => !/^[A-Z]{4}$/.test(a));
  if (malformed.length > 0) throw new Error(`Not ICAO airport codes: ${malformed.join(", ")}.`);
  const responses = [...(previous?.responses ?? [])];
  const file: FetchFile = {
    source: SOURCE,
    airlineIcao,
    weekStart,
    // An airport from an earlier run stays only if it has answered, so a mistyped code does not.
    airports: [...new Set([...responses.map((r) => r.airport), ...airports])],
    responses,
  };
  const have = new Set(responses.map(windowKey));
  const needed = planWindows(file.airports, weekStart).filter((w) => !have.has(windowKey(w)));
  const todo = needed.slice(0, maxRequests);
  const cost = todo.length * config.unitsPerRequest;
  if (cost > config.unitBudget) {
    throw new Error(`This would use ${String(cost)} units, over the budget of ${String(config.unitBudget)}.`);
  }

  let sent = 0;
  const result = (error?: Error): FetchResult => ({
    file,
    unitsUsed: sent * config.unitsPerRequest,
    remaining: needed.length - (responses.length - have.size),
    ...(error && { error }),
  });

  for (const window of todo) {
    if (sent > 0) await new Promise((resolve) => setTimeout(resolve, config.pauseMs));
    const url = `${config.baseUrl}/flights/airports/icao/${window.airport}/${window.from}/${window.to}?${settings.toString()}`;
    sent += 1;
    try {
      const response = await request(url, {
        headers: { "X-Api-Key": apiKey },
        signal: AbortSignal.timeout(60_000),
      });
      if (!response.ok) {
        throw new Error(`AeroDataBox answered ${String(response.status)} for ${windowKey(window)}.`);
      }
      // 204 means no flights in that window.
      const body: unknown = response.status === 204 ? {} : await response.json();
      responses.push({ ...window, body });
    } catch (error) {
      return result(error instanceof Error ? error : new Error(String(error)));
    }
    onProgress?.(window, sent, todo.length);
  }
  return result();
}
