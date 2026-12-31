import {
  applyProfile,
  saveDataset,
  seedReference,
  setAirlineStatus,
  type Database,
  type ProfileInput,
} from "@crosswind/db";
import { readFileSync } from "node:fs";
import { planWindows, type FetchFile } from "./aerodatabox.ts";
import { prepareImport, type ImportSeeds } from "./import.ts";
import { readRuleSets } from "./seed-files.ts";

/* A made-up airline with made-up flights. Real fetched data is never committed. */

export const WEEK = "2026-10-05";

export const seeds: ImportSeeds = {
  airline: {
    icao: "EXA",
    iata: "EX",
    name: "Example Air",
    flightCodes: ["EXA", "EX"],
    source: "made up",
    confidence: "assumed",
    note: "",
  },
  families: [
    { id: "a320", name: "A320 family", types: ["A320", "A21N"] },
    { id: "b737", name: "737 family", types: ["B738"] },
  ],
  models: {
    types: { "Airbus A320": "A320", "Airbus A321 NEO": "A21N", "Boeing 737-800": "B738" },
    families: { "Boeing 737": "b737" },
    skip: { models: ["Boeing 717"] },
  },
  holidays: [{ name: "Made-up Day", from: "2026-10-12", to: "2026-10-13" }],
};

/** Invented airports. Offsets are written into each time, as the source does. */
const airports = {
  AAAA: { icao: "AAAA", iata: "AAA", name: "Alpha", lat: 40, lon: -75, timeZone: "America/New_York", offset: "-04:00" },
  BBBB: { icao: "BBBB", iata: "BBB", name: "Bravo", lat: 34, lon: -118, timeZone: "America/Los_Angeles", offset: "-07:00" },
  CCCC: { icao: "CCCC", iata: "CCC", name: "Charlie", lat: 41, lon: -87, timeZone: "America/Chicago", offset: "-05:00" },
};
type Code = keyof typeof airports;

export interface FlightInput {
  number: string;
  from: Code;
  to: Code;
  /** Local, "2026-10-05 08:00". */
  departs: string;
  arrives: string;
  model?: string;
  reg?: string | undefined;
  quality?: string[];
  codeshareStatus?: string;
  isCargo?: boolean;
  airline?: object;
  /** Extra fields for the departure, such as a revised time. */
  extra?: object;
}

/** One flight as the source writes it, seen from `hub`, whose own details are left out. */
function flight(input: FlightInput, hub: Code) {
  const side = (code: Code, local: string) => {
    const { lat, lon, offset, ...airport } = airports[code];
    return {
      ...(code !== hub && { airport: { ...airport, location: { lat, lon } } }),
      scheduledTime: { utc: "unused", local: `${local}${offset}` },
      quality: input.quality ?? ["Basic", "Live"],
    };
  };
  return {
    number: input.number,
    status: "Arrived",
    codeshareStatus: input.codeshareStatus ?? "Unknown",
    isCargo: input.isCargo ?? false,
    departure: { ...side(input.from, input.departs), ...input.extra },
    arrival: side(input.to, input.arrives),
    ...(input.model && { aircraft: { model: input.model, ...(input.reg && { reg: input.reg }) } }),
    airline: input.airline ?? { name: "Example Air", iata: "EX", icao: "EXA" },
  };
}

/** A complete fetch file for the hubs, holding every flight that touches one of them. */
export function fetchFile(hubs: Code[], flights: FlightInput[]): FetchFile {
  const responses = planWindows(hubs, WEEK).map((window) => {
    const inWindow = (time: string) => {
      const local = time.replace(" ", "T");
      return local >= window.from && local <= window.to;
    };
    const hub = window.airport as Code;
    return {
      ...window,
      body: {
        departures: flights.filter((f) => f.from === hub && inWindow(f.departs)).map((f) => flight(f, hub)),
        arrivals: flights.filter((f) => f.to === hub && inWindow(f.arrives)).map((f) => flight(f, hub)),
      },
    };
  });
  return { source: "aerodatabox", airlineIcao: "EXA", weekStart: WEEK, airports: hubs, responses };
}

/** The same flight on each of the given October days. */
export function daily(days: number[], input: Omit<FlightInput, "departs" | "arrives">, departs: string, arrives: string): FlightInput[] {
  return days.map((day) => {
    const date = `2026-10-${String(day).padStart(2, "0")}`;
    return { ...input, departs: `${date} ${departs}`, arrives: `${date} ${arrives}` };
  });
}

export const profile: ProfileInput = {
  airlineIcao: "EXA",
  familyId: "a320",
  rosterType: "seniority-trip-lines",
  ruleSetId: "faa-part-117",
  bases: [
    { code: "ALB", name: "Alpha and Bravo", airports: ["AAAA", "BBBB"] },
    { code: "BBB", name: "Bravo", airports: ["BBBB"] },
    { code: "CCC", name: "Charlie", airports: ["CCCC"] },
    { code: "ZZZ", name: "No flights", airports: ["ZZZZ"] },
  ],
  // The engine reads its settings from the profile, so the made-up airline borrows Delta's.
  profile: JSON.parse(
    readFileSync(new URL("../../seed/airlines/dal-a320.profile.json", import.meta.url), "utf8"),
  ),
};

const everyDay = [5, 6, 7, 8, 9, 10, 11];
const flown = { model: "Airbus A320", reg: "X-1" };
export const network: FlightInput[] = [
  ...daily(everyDay, { number: "EX 100", from: "AAAA", to: "BBBB", ...flown }, "08:00", "08:30"),
  ...daily(everyDay, { number: "EX 101", from: "BBBB", to: "AAAA", ...flown }, "09:30", "16:00"),
  // Charlie has a flight out and none back, so no trip can start there.
  ...daily([5], { number: "EX 300", from: "CCCC", to: "AAAA", ...flown }, "09:00", "12:00"),
];

export async function seedMadeUpReference(db: Database): Promise<void> {
  const { icao, iata, name } = seeds.airline;
  const ruleSets = readRuleSets().map(({ id, name: title, limits }) => ({ id, name: title, limits }));
  await seedReference(db, { families: seeds.families, airlines: [{ icao, iata, name }], ruleSets });
}

/** A complete, live, made-up airline for the browser tests. */
export async function seedMadeUpAirline(db: Database): Promise<void> {
  await seedMadeUpReference(db);
  await saveDataset(db, prepareImport(fetchFile(["AAAA", "BBBB"], network), seeds).dataset);
  await applyProfile(db, profile);
  await setAirlineStatus(db, "EXA", "live");
}
