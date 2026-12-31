import { readFileSync } from "node:fs";
import {
  applyProfile,
  listDatasets,
  listPickerOptions,
  loadGeneratorData,
  publishProblems,
  saveDataset,
  setAirlineStatus,
} from "@crosswind/db";
import * as schema from "@crosswind/db/schema";
import { createTestDb, type TestDb } from "@crosswind/db/testing";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { generateRoster } from "@crosswind/domain";
import { changeAirline, checkAirline } from "./check.ts";
import { printRoster } from "./preview.ts";
import { fetchFile, network, profile, seedMadeUpAirline, seedMadeUpReference, seeds } from "./fixtures.ts";
import { prepareImport } from "./import.ts";
import { parseProfile } from "@crosswind/db/profile-schema";
import { readRuleSets } from "./seed-files.ts";

type Json = Record<string, unknown>;
const delta = () =>
  JSON.parse(readFileSync(new URL("../../seed/airlines/dal-a320.profile.json", import.meta.url), "utf8")) as Json;

describe("roster profile file", () => {
  it("accepts the Delta profile", () => {
    const parsed = parseProfile(delta());
    expect(parsed).toMatchObject({ airlineIcao: "DAL", familyId: "a320", ruleSetId: "faa-part-117" });
    expect(parsed.bases.find((b) => b.code === "NYC")?.airports).toEqual(["KJFK", "KLGA"]);
  });

  it.each([
    ["trips.lengthDays.value", (p: Json) => ((p.trips as Json).lengthDays = { value: [5, 1], confidence: "assumed", source: null, note: "x" })],
    ["standby.callOutProbability.source", (p: Json) => ((p.standby as Json).callOutProbability = { value: 0.5, confidence: "evidenced", source: null, note: "x" })],
    ["standby.callOutProbability.value", (p: Json) => ((p.standby as Json).callOutProbability = { value: 6, confidence: "assumed", source: null, note: "x" })],
    ["dutyTimes", (p: Json) => delete p.dutyTimes],
    ["rosterType", (p: Json) => (p.rosterType = "something-else")],
  ])("names the failing field: %s", (field, damage) => {
    const file = delta();
    damage(file);
    expect(() => parseProfile(file)).toThrow(field);
  });
});

describe("rule set", () => {
  it("matches Part 117 at hand-checked points", () => {
    const limits = readRuleSets().find((r) => r.id === "faa-part-117")?.limits;
    const duty = (hour: number, legs: number) => {
      const row = limits?.dutyPeriod.find((b) => hour * 60 >= b.from && hour * 60 < b.to)?.maxMinutesByLegs;
      return (row?.[Math.min(legs, row.length) - 1] ?? NaN) / 60;
    };
    expect([duty(3, 1), duty(4, 4), duty(5, 5), duty(7, 2), duty(11, 3), duty(17, 7), duty(23, 4), duty(8, 9)]).toEqual([
      9, 10, 11.5, 14, 13, 9, 9, 11.5,
    ]);
    expect(limits?.flightTime.map((b) => b.maxMinutes / 60)).toEqual([8, 9, 8]);
    expect(limits?.dutyPeriod.every((b) => b.maxMinutesByLegs.length === 7)).toBe(true);
  });
});

describe("publishing", () => {
  let test: TestDb;
  beforeEach(async () => {
    test = await createTestDb();
  });
  afterEach(() => test.close());

  it("lists what is missing, and nothing once the airline is complete", async () => {
    const { db } = test;
    await seedMadeUpReference(db);
    expect((await publishProblems(db, "EXA")).join(" ")).toMatch(/profile.*rule set.*bases.*schedule/);
    await applyProfile(db, profile);
    expect(await publishProblems(db, "EXA")).toEqual(["It has no imported schedule."]);
    await saveDataset(db, prepareImport(fetchFile(["AAAA", "BBBB"], network), seeds).dataset);
    expect(await publishProblems(db, "EXA")).toEqual([]);
  });

  it("changes nothing when the rule set is unknown", async () => {
    const { db } = test;
    await seedMadeUpReference(db);
    await expect(applyProfile(db, { ...profile, ruleSetId: "nope" })).rejects.toThrow(/ruleSet/);
    expect(await db.select().from(schema.rosterProfile)).toEqual([]);
  });

  it("offers live airlines only, and only bases with departures", async () => {
    const { db } = test;
    await seedMadeUpAirline(db);
    expect((await listPickerOptions(db)).map((o) => [o.baseCode, o.weeklyDepartures])).toEqual([
      ["ALB", 14],
      ["BBB", 7],
      ["CCC", 1],
    ]);
    await setAirlineStatus(db, "EXA", "draft");
    expect(await listPickerOptions(db)).toEqual([]);
  });

  it("replaces bases when a profile is applied again, and reseeding keeps an airline live", async () => {
    const { db } = test;
    await seedMadeUpAirline(db);
    await applyProfile(db, { ...profile, bases: profile.bases.slice(1, 2) });
    await seedMadeUpReference(db);
    expect((await listPickerOptions(db)).map((o) => o.baseCode)).toEqual(["BBB"]);
  });

  it("uses only the most recent week", async () => {
    const { db } = test;
    await seedMadeUpAirline(db);
    const { dataset } = prepareImport(fetchFile(["AAAA", "BBBB"], network), seeds);
    await saveDataset(db, { ...dataset, weekStart: "2026-10-12", weekEnd: "2026-10-18", legs: dataset.legs.slice(0, 1) });
    expect((await listPickerOptions(db)).map((o) => o.weeklyDepartures)).toEqual([7]);
    expect((await listDatasets(db)).map((d) => [d.weekStart, d.legs])).toEqual([
      ["2026-10-12", 1],
      ["2026-10-05", 3],
    ]);
  });

  it("checks rosters for every base, and says which bases cannot make one", async () => {
    const { db } = test;
    await seedMadeUpAirline(db);
    const all = await checkAirline(db, "EXA", 12);
    expect(all.problems.some((p) => p.startsWith("a320 ALB"))).toBe(false);
    expect(all.problems).toContain("a320 CCC junior seed 0: no legal roster found");
    expect(all.problems).toContain("a320 ZZZ: no departures in the imported schedule");

    await applyProfile(db, { ...profile, bases: profile.bases.slice(0, 1) });
    expect(await checkAirline(db, "EXA", 30)).toEqual({ rosters: 30, problems: [] });
  });

  it("names a base airport with no departures, or with another airport's IATA code", async () => {
    const { db } = test;
    await seedMadeUpAirline(db);
    const file = delta();
    const value = [{ code: "ALB", name: "Alpha", airports: [{ iata: "AAA", icao: "AAAA" }, { iata: "XXX", icao: "BBBB" }] }];
    file.bases = { value, confidence: "assumed", source: null, note: "x" };
    await applyProfile(db, { ...profile, profile: file, bases: [{ code: "ALB", name: "Alpha", airports: ["AAAA", "BBBB", "YYYY"] }] });
    expect((await checkAirline(db, "EXA", 3)).problems).toEqual([
      "BBBB is BBB in the schedule but XXX in the profile",
      "a320 ALB: no departures from YYYY",
    ]);
  });

  it("changes a live airline only if it still passes the roster check", async () => {
    const { db } = test;
    await seedMadeUpAirline(db);
    const good = { ...profile, bases: profile.bases.slice(0, 1) };
    await changeAirline(db, "EXA", (tx) => applyProfile(tx, good), 3);
    const before = await listPickerOptions(db);
    expect(before.map((o) => o.baseCode)).toEqual(["ALB"]);

    const { dataset } = prepareImport(fetchFile(["AAAA", "BBBB"], network), seeds);
    const oneWay = { ...dataset, legs: dataset.legs.slice(0, 1) };
    await expect(changeAirline(db, "EXA", (tx) => saveDataset(tx, oneWay), 3)).rejects.toThrow(/live, so nothing was changed/);
    await expect(changeAirline(db, "EXA", (tx) => applyProfile(tx, profile), 3)).rejects.toThrow(/ZZZ: no departures/);
    expect(await listPickerOptions(db)).toEqual(before);

    await setAirlineStatus(db, "EXA", "draft");
    await changeAirline(db, "EXA", (tx) => saveDataset(tx, oneWay), 3);
    expect((await listDatasets(db)).map((d) => d.legs)).toEqual([1]);
  });

  it("prints a roster as text, one line for each day", async () => {
    const { db } = test;
    await seedMadeUpAirline(db);
    const data = await loadGeneratorData(db, { airlineIcao: "EXA", familyId: "a320", baseCode: "ALB" });
    const roster = data && generateRoster({ ...data, seed: 1, seniority: "mid" });
    if (!roster) throw new Error("No roster found");
    const text = printRoster(roster, data);
    expect(text.match(/^[ \d]\d [A-Z]{3} {2}(FLT|OFF)/gm)).toHaveLength(28);
    expect(text).toContain("AAA to BBB  1200Z 1530Z  (0800L AAA)  A320");
  });

  it("loads what the engine needs, for live airlines only", async () => {
    const { db } = test;
    await seedMadeUpAirline(db);
    const request = { airlineIcao: "EXA", familyId: "a320", baseCode: "ALB" };
    const data = await loadGeneratorData(db, request);
    expect(data).toMatchObject({
      base: { code: "ALB", timeZone: "America/New_York", airports: ["AAAA", "BBBB"] },
      firstMonday: "2026-10-05",
      ruleSetName: "FAA Part 117",
      dutyTimes: { minTurnaroundMinutes: 35 },
    });
    expect(data?.style.lengthWeights.map((w) => w.days)).toEqual([1, 2, 3, 4, 5]);
    expect(data?.targets).toMatchObject({
      // 66, 76 and 86 hours a month, and 13 to 17 days off, scaled to 28 days.
      creditMinutes: { min: 3696, target: 4256, max: 4816 },
      daysOff: { min: 13, max: 15 },
    });
    expect(data?.confidence.assumed).toBeGreaterThan(0);
    expect(data?.legs).toHaveLength(3);
    expect(await loadGeneratorData(db, { ...request, baseCode: "NOPE" })).toBeUndefined();
    await setAirlineStatus(db, "EXA", "draft");
    expect(await loadGeneratorData(db, request)).toBeUndefined();
    expect(await loadGeneratorData(db, request, { includeDrafts: true })).toEqual(data);
  });
});
