import type { RuleSetLimits } from "@crosswind/domain";
import { sql } from "drizzle-orm";
import type { Database } from "./client.ts";
import { aircraftFamily, aircraftType, airline, ruleSet } from "./schema.ts";

export interface ReferenceData {
  families: { id: string; name: string; types: string[] }[];
  airlines: { icao: string; iata: string; name: string }[];
  ruleSets: { id: string; name: string; limits: RuleSetLimits }[];
}

/** Writes the curated reference tables. Repeatable, and leaves an airline's draft or live status alone. */
export async function seedReference(db: Database, data: ReferenceData): Promise<void> {
  await db.transaction(async (tx) => {
    await tx
      .insert(aircraftFamily)
      .values(data.families.map(({ id, name }) => ({ id, name })))
      .onConflictDoUpdate({ target: aircraftFamily.id, set: { name: sql`excluded.name` } });
    await tx
      .insert(aircraftType)
      .values(data.families.flatMap((f) => f.types.map((icao) => ({ icao, familyId: f.id }))))
      .onConflictDoUpdate({ target: aircraftType.icao, set: { familyId: sql`excluded.family_id` } });
    await tx
      .insert(airline)
      .values(data.airlines)
      .onConflictDoUpdate({
        target: airline.icao,
        set: { iata: sql`excluded.iata`, name: sql`excluded.name` },
      });
    await tx
      .insert(ruleSet)
      .values(data.ruleSets)
      .onConflictDoUpdate({
        target: ruleSet.id,
        set: { name: sql`excluded.name`, limits: sql`excluded.limits` },
      });
  });
}
