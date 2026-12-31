import { rankBases, saveDataset } from "@crosswind/db";
import * as schema from "@crosswind/db/schema";
import { createTestDb } from "@crosswind/db/testing";
import { describe, expect, it } from "vitest";
import { daily, fetchFile, seedMadeUpReference, seeds, type FlightInput } from "./fixtures.ts";
import { prepareImport } from "./import.ts";

const A320 = { model: "Airbus A320", reg: "X-1" };
const out = daily([5, 6, 7], { number: "EX 100", from: "AAAA", to: "BBBB", ...A320 }, "08:00", "11:00");
const back = daily([5, 6, 7], { number: "EX 101", from: "BBBB", to: "AAAA", ...A320 }, "12:00", "20:00");
const prepare = (flights: FlightInput[], hubs: ("AAAA" | "BBBB")[] = ["AAAA", "BBBB"]) =>
  prepareImport(fetchFile(hubs, flights), seeds);

describe("schedule import", () => {
  it("turns single flights into weekly legs, once each, though both hubs report them", () => {
    const { dataset, problems } = prepare([...out, ...back]);
    expect(problems).toEqual([]);
    expect(dataset.legs).toHaveLength(2);
    expect(dataset.legs[0]).toMatchObject({
      flightNumber: "EX100",
      originIcao: "AAAA",
      destinationIcao: "BBBB",
      departureLocal: "08:00",
      arrivalLocal: "11:00",
      arrivalDayOffset: 0,
      blockMinutes: 360,
      daysOfWeek: 0b0000111,
      validFrom: "2026-10-05",
      validTo: "2026-10-11",
      familyId: "a320",
      aircraftTypeIcao: "A320",
      registrations: { "2026-10-05": "X-1", "2026-10-06": "X-1", "2026-10-07": "X-1" },
    });
    expect(dataset.airports.map((a) => a.icao).sort()).toEqual(["AAAA", "BBBB"]);
  });

  it("counts an overnight flight that left before the week as that weekday", () => {
    const redEye: FlightInput = { number: "EX 9", from: "BBBB", to: "AAAA", departs: "2026-10-04 23:00", arrives: "2026-10-05 07:00", ...A320 };
    const [leg] = prepare([redEye], ["AAAA"]).dataset.legs;
    expect(leg).toMatchObject({ daysOfWeek: 64, arrivalDayOffset: 1, blockMinutes: 300 });
  });

  it("uses scheduled times, never revised ones", () => {
    const late = out.map((f) => ({ ...f, extra: { revisedTime: { utc: "x", local: "2026-10-05 09:30-04:00" } } }));
    expect(prepare(late).dataset.legs[0]?.departureLocal).toBe("08:00");
  });

  it("splits a flight number whose times change during the week", () => {
    const sunday = daily([11], { number: "EX 100", from: "AAAA", to: "BBBB", ...A320 }, "09:00", "12:00");
    expect(prepare([...out, ...sunday]).dataset.legs.map((l) => l.daysOfWeek)).toEqual([0b0000111, 0b1000000]);
  });

  it("ignores last Sunday's flight when this week's was seen, and flights due before the week", () => {
    const red = (day: string, next: string, departs: string): FlightInput => ({ number: "EX 9", from: "BBBB", to: "AAAA", departs: `${day} ${departs}`, arrives: `${next} 07:00`, ...A320 });
    const both = [red("2026-10-04", "2026-10-05", "23:00"), red("2026-10-11", "2026-10-12", "22:50")];
    expect(prepare(both).dataset.legs.map((l) => [l.departureLocal, l.daysOfWeek])).toEqual([["22:50", 64]]);

    // On Monday's board because it ran late, though it was due on Sunday.
    const file = fetchFile(["AAAA", "BBBB"], [...out, ...daily([5], { number: "EX 200", from: "BBBB", to: "AAAA", ...A320 }, "12:00", "20:00")]);
    const late = JSON.parse(JSON.stringify(file).replaceAll(/"EX 200"(.*?)2026-10-05 12:00(.*?)2026-10-05 20:00/g, '"EX 200"$12026-10-04 12:00$22026-10-04 20:00')) as unknown;
    const { dataset, report } = prepareImport(late, seeds);
    expect(dataset.legs.map((l) => l.flightNumber)).toEqual(["EX100"]);
    expect(report).toContain("1  due before the week");
  });

  it("keeps one of two listings for the same day, at the week's usual times", () => {
    const twice = daily([6], { number: "EX 100", from: "AAAA", to: "BBBB", ...A320 }, "07:56", "11:00");
    const { dataset, report } = prepare([...twice, ...out]);
    expect(dataset.legs.map((l) => [l.departureLocal, l.daysOfWeek])).toEqual([["08:00", 0b0000111]]);
    expect(report).toContain("1  repeats another flight that weekday");
  });

  it("takes the most common type, and shows only a family for timetable-only aircraft", () => {
    const [a, b, c] = out;
    if (!a || !b || !c) throw new Error("fixture");
    const mixed = [a, { ...b, model: "Airbus A321 NEO" }, { ...c, model: "Airbus A321 NEO" }];
    expect(prepare(mixed).dataset.legs[0]?.aircraftTypeIcao).toBe("A21N");

    const basic = out.map((f) => ({ ...f, reg: undefined, quality: ["Basic"] }));
    expect(prepare(basic).dataset.legs[0]).toMatchObject({ familyId: "a320", aircraftTypeIcao: null });

    const generic = out.map((f) => ({ ...f, model: "Boeing 737" }));
    expect(prepare(generic).dataset.legs[0]).toMatchObject({ familyId: "b737", aircraftTypeIcao: null });
  });

  it("drops codeshares and cargo, ignores other airlines, and counts skipped aircraft", () => {
    const [a, b, c] = out;
    if (!a || !b || !c) throw new Error("fixture");
    const { dataset, report } = prepare(
      [
        ...back,
        { ...a, codeshareStatus: "IsCodeshared" },
        { ...b, isCargo: true },
        { ...c, airline: { name: "Other", iata: "OT", icao: "OTH" } },
        { ...c, number: "EX 717", model: "Boeing 717" },
      ],
      ["AAAA"],
    );
    expect(dataset.legs.map((l) => l.flightNumber)).toEqual(["EX101"]);
    expect(report).toContain("1  codeshare duplicate");
    expect(report).toContain("1  cargo");
    expect(report).toMatch(/skipped by aircraft: 1\n\s+1 {2}Boeing 717/);
  });

  it("drops and counts flights with no airport code or scheduled time", () => {
    const file = fetchFile(["AAAA"], out);
    const [first, second] = file.responses.flatMap((r) => (r.body as { departures: Record<string, unknown>[] }).departures);
    if (!first || !second) throw new Error("fixture");
    first.arrival = { airport: { name: "Nowhere" }, scheduledTime: { utc: "x", local: "2026-10-05 11:00-07:00" } };
    second.departure = {};
    const { report, dataset } = prepareImport(file, seeds);
    expect(report).toContain("1  no airport code");
    expect(report).toContain("1  no scheduled time");
    expect(dataset.legs[0]?.daysOfWeek).toBe(0b0000100);
  });

  it("drops a delayed flight whose actual departure was given as the scheduled one", () => {
    const week = daily([5, 6, 7, 8, 9], { number: "EX 100", from: "AAAA", to: "BBBB", ...A320 }, "08:00", "11:00");
    const late = daily([10], { number: "EX 100", from: "AAAA", to: "BBBB", ...A320 }, "10:30", "11:00");
    const { dataset, report } = prepare([...week, ...late]);
    expect(dataset.legs.map((l) => [l.departureLocal, l.daysOfWeek])).toEqual([["08:00", 0b0011111]]);
    expect(report).toContain("1  flight time does not fit the route");
  });

  it("stops on an aircraft it does not know, naming it", () => {
    const { problems, report } = prepare(out.map((f) => ({ ...f, model: "Zeppelin NT" })));
    expect(problems.join()).toMatch(/aircraft-models/);
    expect(report).toContain("3  Zeppelin NT");
  });

  it("stops when an airport has no details, as a lone hub does", () => {
    expect(prepare(out, ["AAAA"]).problems.join()).toMatch(/time zone for: AAAA/);
  });

  it("refuses an incomplete file or another airline's", () => {
    const file = fetchFile(["AAAA"], out);
    expect(() => prepareImport({ ...file, responses: file.responses.slice(1) }, seeds)).toThrow(/incomplete/);
    expect(() => prepareImport({ ...file, airlineIcao: "OTH" }, seeds)).toThrow(/not EXA/);
  });

  it("reports outstations with no way back, and warns about holidays", () => {
    expect(prepare(out).report).toContain("a320: AAAA to BBBB");
    expect(prepare(out).report).not.toContain("WARNING");
    const holidays = [{ name: "Made-up Day", from: "2026-10-11", to: "2026-10-13" }];
    expect(prepareImport(fetchFile(["AAAA"], out), { ...seeds, holidays }).report).toContain("WARNING: this week overlaps Made-up Day");
  });
});

describe("storing an import", () => {
  it("leaves the same rows when run twice, and never changes curated tables", async () => {
    const { db, close } = await createTestDb();
    try {
      await seedMadeUpReference(db);
      const curated = async () => [
        await db.select().from(schema.aircraftFamily),
        await db.select().from(schema.aircraftType),
        await db.select().from(schema.airline),
      ];
      const before = await curated();
      const { dataset } = prepare([...out, ...back]);

      await saveDataset(db, dataset);
      const legs = await db.select().from(schema.scheduledLeg);
      const airports = await db.select().from(schema.airport);
      expect(legs).toHaveLength(2);

      await saveDataset(db, dataset);
      expect(await db.select().from(schema.scheduledLeg)).toEqual(legs);
      expect(await db.select().from(schema.airport)).toEqual(airports);
      expect(await db.select().from(schema.scheduleDataset)).toHaveLength(1);
      expect(await curated()).toEqual(before);

      expect(await rankBases(db, "EXA")).toEqual([
        { familyId: "a320", iata: "AAA", icao: "AAAA", weeklyDepartures: 3 },
        { familyId: "a320", iata: "BBB", icao: "BBBB", weeklyDepartures: 3 },
      ]);
    } finally {
      await close();
    }
  });

  it("changes nothing for an airline that was not seeded", async () => {
    const { db, close } = await createTestDb();
    try {
      await expect(saveDataset(db, prepare(out).dataset)).rejects.toThrow(/Unknown airline/);
      expect(await db.select().from(schema.airport)).toEqual([]);
    } finally {
      await close();
    }
  });
});
