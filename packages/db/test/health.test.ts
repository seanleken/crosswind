import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { readHealth } from "../src/index.ts";
import { appMetadata } from "../src/schema.ts";
import { createTestDb, type TestDb } from "../src/testing.ts";

describe("database on PGlite", () => {
  let test: TestDb;
  beforeEach(async () => {
    test = await createTestDb();
  });
  afterEach(() => test.close());

  it("migrates from empty and reads the health value", async () => {
    const health = await readHealth(test.db);
    expect(health.value).toBe("ok");
    expect(health.checkedAt).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
  });

  it("says what is wrong when the row is missing", async () => {
    await test.db.delete(appMetadata);
    await expect(readHealth(test.db)).rejects.toThrow(/migrations/);
  });

  it("starts each test from a fresh database", async () => {
    expect(await test.db.select().from(appMetadata)).toEqual([{ key: "health", value: "ok" }]);
  });
});
