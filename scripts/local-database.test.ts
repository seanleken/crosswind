import { describe, expect, it } from "vitest";
import { assertLocal, databaseName } from "./local-database.ts";

describe("local database guard", () => {
  it("accepts this computer", () => {
    expect(databaseName(assertLocal("postgres://localhost:5432/crosswind_dev"))).toBe("crosswind_dev");
  });

  it.each([
    "postgres://u:p@ep-example.eu-central-1.aws.neon.tech/neondb",
    "postgres://localhost.example.com/x",
    "postgres://localhost/x?host=ep-example.neon.tech",
  ])("refuses %s", (url) => {
    expect(() => assertLocal(url)).toThrow(/Refusing/);
  });

  it("refuses names that would need quoting", () => {
    expect(() => databaseName(new URL('postgres://localhost/a"b'))).toThrow();
    expect(() => databaseName(new URL("postgres://localhost/"))).toThrow();
  });
});
