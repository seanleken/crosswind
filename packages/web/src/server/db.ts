import { createDb, type Database } from "@crosswind/db";
import { readEnv } from "./env";

let db: Database | undefined;

export function getDb(): Database {
  db ??= createDb(readEnv().DATABASE_URL);
  return db;
}
