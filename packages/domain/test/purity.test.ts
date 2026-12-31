import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

const root = fileURLToPath(new URL("../../..", import.meta.url));
// Linted under a real file's path, because type-aware rules need a file the project knows.
const filePath = fileURLToPath(new URL("../src/index.ts", import.meta.url));
const eslint = new ESLint({ cwd: root });

async function purityErrors(code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? [])
    .filter((m) => m.ruleId?.startsWith("no-restricted-"))
    .map((m) => m.message);
}

describe("domain purity lint", () => {
  it.each([
    ["the database package", `import "@crosswind/db";`],
    ["a database client", `import pg from "pg"; export { pg };`],
    ["Drizzle", `export { sql } from "drizzle-orm";`],
    ["PGlite", `import { PGlite } from "@electric-sql/pglite"; export { PGlite };`],
    ["a network library", `import http from "node:http"; export { http };`],
    ["the file system", `import { readFileSync } from "fs"; export { readFileSync };`],
    ["another package by path", `export * from "../../db/src/index.ts";`],
    ["a dynamic import", `export const x = import("pg");`],
    ["fetch", `export const x = fetch("https://example.com");`],
    ["process", `export const x = process.env;`],
    ["new Date", `export const x = new Date();`],
    ["Date.now", `export const x = Date.now();`],
    ["globalThis", `export const x = globalThis.Date.now();`],
    ["performance", `export const x = performance.now();`],
    ["Math.random", `export const x = Math.random();`],
    ["destructured Math.random", `export const { random } = Math;`],
    ["crypto", `export const x = crypto.randomUUID();`],
    ["Luxon's clock", `import { DateTime } from "luxon"; export const x = DateTime.now();`],
    ["Luxon's local()", `import { DateTime } from "luxon"; export const x = DateTime.local();`],
    ["Luxon's utc()", `import { DateTime } from "luxon"; export const x = DateTime.utc();`],
    ["Luxon's Settings", `import { Settings } from "luxon"; export const x = Settings.now();`],
  ])("rejects %s", async (_name, code) => {
    expect(await purityErrors(code)).not.toHaveLength(0);
  });

  it("allows Luxon with explicit times, and relative imports", async () => {
    const code = `
      import { DateTime } from "luxon";
      export * from "./time.ts";
      export const x = DateTime.fromISO("2026-12-31T10:55:00Z", { zone: "utc" });
      export const y = Math.floor(1.5);
    `;
    expect(await purityErrors(code)).toEqual([]);
  });
});
