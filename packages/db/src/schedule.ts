import { desc, eq, sql, type SQLWrapper } from "drizzle-orm";
import type { Database } from "./client.ts";
import { airline, airport, route, scheduleDataset, scheduledLeg } from "./schema.ts";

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

/** The dataset an airline's rosters are built from: its most recent week. */
export const latestDatasetId = (airlineIcao: SQLWrapper) => sql<number>`(
  select ${scheduleDataset.id} from ${scheduleDataset}
  where ${scheduleDataset.airlineIcao} = ${airlineIcao}
  order by ${scheduleDataset.weekStart} desc, ${scheduleDataset.id} desc limit 1
)`;

/** Airports by weekly departures for each family. */
export async function rankBases(db: Database, airlineIcao: string): Promise<BaseCandidate[]> {
  const weeklyDepartures = sql<number>`sum(${route.weeklyDepartures})::int`;
  return db
    .select({ familyId: route.familyId, iata: airport.iata, icao: airport.icao, weeklyDepartures })
    .from(route)
    .innerJoin(airport, eq(airport.icao, route.originIcao))
    .where(eq(route.datasetId, latestDatasetId(sql`${airlineIcao}`)))
    .groupBy(route.familyId, airport.iata, airport.icao)
    .orderBy(route.familyId, desc(weeklyDepartures), airport.iata);
}

export interface DatasetSummary {
  airline: string;
  source: string;
  licence: string;
  weekStart: string;
  weekEnd: string;
  /** ISO date, UTC. */
  importedOn: string;
  legs: number;
}

export async function listDatasets(db: Database): Promise<DatasetSummary[]> {
  return db
    .select({
      airline: airline.name,
      source: scheduleDataset.source,
      licence: scheduleDataset.licence,
      weekStart: scheduleDataset.weekStart,
      weekEnd: scheduleDataset.weekEnd,
      importedOn: sql<string>`to_char(${scheduleDataset.importedAt} at time zone 'utc', 'YYYY-MM-DD')`,
      legs: sql<number>`count(${scheduledLeg.flightNumber})::int`,
    })
    .from(scheduleDataset)
    .innerJoin(airline, eq(airline.icao, scheduleDataset.airlineIcao))
    .leftJoin(scheduledLeg, eq(scheduledLeg.datasetId, scheduleDataset.id))
    .groupBy(scheduleDataset.id, airline.name)
    .orderBy(airline.name, desc(scheduleDataset.weekStart));
}
