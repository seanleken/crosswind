import { desc, eq, sql } from "drizzle-orm";
import type { Database } from "./client.ts";
import { airline, airport, scheduleDataset, scheduledLeg } from "./schema.ts";

export type AirportRow = typeof airport.$inferInsert;
export type LegRow = Omit<typeof scheduledLeg.$inferInsert, "datasetId">;

export interface Dataset {
  airlineIcao: string;
  source: string;
  licence: string;
  weekStart: string;
  weekEnd: string;
  airports: AirportRow[];
  legs: LegRow[];
}

const BATCH = 500;

function* batches<T>(rows: T[]): Generator<T[]> {
  for (let i = 0; i < rows.length; i += BATCH) yield rows.slice(i, i + BATCH);
}

/**
 * Stores one airline's week. Importing the same week again replaces its legs, so the rows end up the same.
 * Writes airports, datasets and legs only: curated tables are never touched.
 */
export async function saveDataset(db: Database, data: Dataset): Promise<void> {
  await db.transaction(async (tx) => {
    const known = await tx.select().from(airline).where(eq(airline.icao, data.airlineIcao));
    if (known.length === 0) {
      throw new Error(`Unknown airline ${data.airlineIcao}: add it to seed/airlines.json and run the seed.`);
    }
    for (const rows of batches(data.airports)) {
      await tx
        .insert(airport)
        .values(rows)
        .onConflictDoUpdate({
          target: airport.icao,
          set: {
            iata: sql`excluded.iata`,
            name: sql`excluded.name`,
            latitude: sql`excluded.latitude`,
            longitude: sql`excluded.longitude`,
            timeZone: sql`excluded.time_zone`,
          },
        });
    }
    const [dataset] = await tx
      .insert(scheduleDataset)
      .values({
        airlineIcao: data.airlineIcao,
        source: data.source,
        licence: data.licence,
        weekStart: data.weekStart,
        weekEnd: data.weekEnd,
      })
      .onConflictDoUpdate({
        target: [scheduleDataset.airlineIcao, scheduleDataset.source, scheduleDataset.weekStart],
        set: { licence: sql`excluded.licence`, importedAt: sql`now()` },
      })
      .returning({ id: scheduleDataset.id });
    if (!dataset) throw new Error("The dataset was not stored.");
    await tx.delete(scheduledLeg).where(eq(scheduledLeg.datasetId, dataset.id));
    for (const rows of batches(data.legs)) {
      await tx.insert(scheduledLeg).values(rows.map((row) => ({ ...row, datasetId: dataset.id })));
    }
  });
}

export interface BaseCandidate {
  familyId: string;
  iata: string;
  icao: string;
  weeklyDepartures: number;
}

/** Airports by weekly departures for each family, in the airline's most recent week. */
export async function rankBases(db: Database, airlineIcao: string): Promise<BaseCandidate[]> {
  const [latest] = await db
    .select({ id: scheduleDataset.id })
    .from(scheduleDataset)
    .where(eq(scheduleDataset.airlineIcao, airlineIcao))
    .orderBy(desc(scheduleDataset.weekStart), desc(scheduleDataset.id))
    .limit(1);
  if (!latest) return [];
  const weeklyDepartures = sql<number>`sum(bit_count(${scheduledLeg.daysOfWeek}::int::bit(7)))::int`;
  return db
    .select({
      familyId: scheduledLeg.familyId,
      iata: airport.iata,
      icao: airport.icao,
      weeklyDepartures,
    })
    .from(scheduledLeg)
    .innerJoin(airport, eq(airport.icao, scheduledLeg.originIcao))
    .where(eq(scheduledLeg.datasetId, latest.id))
    .groupBy(scheduledLeg.familyId, airport.iata, airport.icao)
    .orderBy(scheduledLeg.familyId, desc(weeklyDepartures), airport.iata);
}
