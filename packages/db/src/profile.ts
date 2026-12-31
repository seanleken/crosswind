import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import type { Database } from "./client.ts";
import { profileSchema } from "./profile-schema.ts";
import {
  aircraftFamily,
  airline,
  airport,
  base,
  rosterProfile,
  route,
  ruleSet,
  scheduleDataset,
} from "./schema.ts";
import { latestDatasetId } from "./schedule.ts";

export interface ProfileInput {
  airlineIcao: string;
  familyId: string;
  rosterType: string;
  ruleSetId: string;
  bases: { code: string; name: string; airports: string[] }[];
  /** The whole validated file. */
  profile: unknown;
}

/** Stores a roster profile and its bases, replacing any earlier version. */
export async function applyProfile(db: Database, input: ProfileInput): Promise<void> {
  const { airlineIcao, familyId, rosterType, ruleSetId, profile } = input;
  await db.transaction(async (tx) => {
    const known = await tx.select({ id: ruleSet.id }).from(ruleSet).where(eq(ruleSet.id, ruleSetId));
    if (known.length === 0) throw new Error(`ruleSet: "${ruleSetId}" has not been seeded.`);
    await tx
      .insert(rosterProfile)
      .values({ airlineIcao, familyId, rosterType, ruleSetId, profile })
      .onConflictDoUpdate({
        target: [rosterProfile.airlineIcao, rosterProfile.familyId],
        set: { rosterType, ruleSetId, profile },
      });
    await tx.delete(base).where(and(eq(base.airlineIcao, airlineIcao), eq(base.familyId, familyId)));
    await tx.insert(base).values(input.bases.map((b) => ({ ...b, airlineIcao, familyId })));
  });
}

/** Why an airline cannot be published yet. Empty when it can. */
export async function publishProblems(db: Database, airlineIcao: string): Promise<string[]> {
  const count = sql<number>`count(*)::int`;
  const [profiles] = await db
    .select({ all: count, withRules: sql<number>`count(${ruleSet.id})::int` })
    .from(rosterProfile)
    .leftJoin(ruleSet, eq(ruleSet.id, rosterProfile.ruleSetId))
    .where(eq(rosterProfile.airlineIcao, airlineIcao));
  const [bases] = await db.select({ all: count }).from(base).where(eq(base.airlineIcao, airlineIcao));
  const [datasets] = await db
    .select({ all: count })
    .from(scheduleDataset)
    .where(eq(scheduleDataset.airlineIcao, airlineIcao));
  return [
    ...(profiles?.all ? [] : ["It has no roster profile."]),
    ...(profiles?.withRules === profiles?.all && profiles?.all ? [] : ["It has no rule set."]),
    ...(bases?.all ? [] : ["It has no bases."]),
    ...(datasets?.all ? [] : ["It has no imported schedule."]),
  ];
}

/** Base airports whose IATA and ICAO codes in the profile are not the same airport in the schedule. */
export async function mislabelledAirports(db: Database, airlineIcao: string): Promise<string[]> {
  const profiles = await db
    .select({ profile: rosterProfile.profile })
    .from(rosterProfile)
    .where(eq(rosterProfile.airlineIcao, airlineIcao));
  const listed = profiles.flatMap((p) => profileSchema.parse(p.profile).bases.value.flatMap((b) => b.airports));
  if (listed.length === 0) return [];
  const known = await db
    .select({ icao: airport.icao, iata: airport.iata })
    .from(airport)
    .where(inArray(airport.icao, listed.map((a) => a.icao)));
  const iataOf = new Map(known.map((a) => [a.icao, a.iata]));
  const wrong = listed.flatMap(({ icao, iata }) => {
    const actual = iataOf.get(icao);
    return actual && actual !== iata ? [`${icao} is ${actual} in the schedule but ${iata} in the profile`] : [];
  });
  return [...new Set(wrong)];
}

export async function isLive(db: Database, airlineIcao: string): Promise<boolean> {
  const [found] = await db.select({ status: airline.status }).from(airline).where(eq(airline.icao, airlineIcao));
  return found?.status === "live";
}

/** Every family and base in an airline's profiles, live or not. */
export async function listAirlineChoices(
  db: Database,
  airlineIcao: string,
): Promise<{ familyId: string; baseCode: string }[]> {
  return db
    .select({ familyId: base.familyId, baseCode: base.code })
    .from(base)
    .where(eq(base.airlineIcao, airlineIcao))
    .orderBy(asc(base.familyId), asc(base.code));
}

export async function setAirlineStatus(
  db: Database,
  airlineIcao: string,
  status: "draft" | "live",
): Promise<void> {
  const changed = await db
    .update(airline)
    .set({ status })
    .where(eq(airline.icao, airlineIcao))
    .returning({ icao: airline.icao });
  if (changed.length === 0) throw new Error(`Unknown airline ${airlineIcao}: run the seed first.`);
}

export interface PickerOption {
  airlineIcao: string;
  airlineIata: string;
  airlineName: string;
  familyId: string;
  familyName: string;
  baseCode: string;
  baseName: string;
  weeklyDepartures: number;
}

/** Every airline, family and base a roster can be built for: live, with a profile and with departures. */
export async function listPickerOptions(db: Database): Promise<PickerOption[]> {
  const weeklyDepartures = sql<number>`sum(${route.weeklyDepartures})::int`;
  return db
    .select({
      airlineIcao: airline.icao,
      airlineIata: airline.iata,
      airlineName: airline.name,
      familyId: aircraftFamily.id,
      familyName: aircraftFamily.name,
      baseCode: base.code,
      baseName: base.name,
      weeklyDepartures,
    })
    .from(base)
    .innerJoin(airline, eq(airline.icao, base.airlineIcao))
    .innerJoin(aircraftFamily, eq(aircraftFamily.id, base.familyId))
    .innerJoin(
      route,
      and(
        eq(route.datasetId, latestDatasetId(airline.icao)),
        eq(route.familyId, base.familyId),
        sql`${route.originIcao} = any(${base.airports})`,
      ),
    )
    .where(eq(airline.status, "live"))
    .groupBy(airline.icao, aircraftFamily.id, base.code, base.name)
    .orderBy(asc(airline.name), asc(aircraftFamily.name), desc(weeklyDepartures));
}
