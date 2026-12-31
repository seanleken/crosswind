import { expect, it } from "vitest";
import { modelMatcher } from "./models.ts";
import { readAirline, readFamilies, readHolidays, readModels, readProfileAirports } from "./seed-files.ts";
import { overlappingHolidays } from "./timetable.ts";

it("has valid seed files, with every model mapped to a known family", () => {
  const match = modelMatcher(readModels(), readFamilies());
  expect(match("airbus a321neo")).toEqual({ kind: "type", type: "A21N", familyId: "a320" });
  expect(match("Boeing 757")).toEqual({ kind: "family", familyId: "b757-767" });
  expect(match("Boeing 717-200")).toEqual({ kind: "skip" });
  expect(match("Zeppelin NT")).toBeUndefined();
  expect(readAirline("DAL").iata).toBe("DL");
  expect(readProfileAirports("dal-a320.profile.json")).toHaveLength(8);
});

it("treats 7 to 13 December 2026 as an ordinary week, and Christmas as not", () => {
  expect(overlappingHolidays("2026-12-07", "2026-12-13", readHolidays())).toEqual([]);
  expect(overlappingHolidays("2026-12-21", "2026-12-27", readHolidays())).toHaveLength(1);
});
