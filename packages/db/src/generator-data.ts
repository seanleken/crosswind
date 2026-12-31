import type { Airport, Base, DutyTimes, RosterTargets, RuleSetLimits, TripStyle, WeeklyLeg } from "@crosswind/domain";
import { and, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Database } from "./client.ts";
import { countConfidence, engineSettings, profileSchema, type Confidence } from "./profile-schema.ts";
import { latestDatasetId } from "./schedule.ts";
import { airline, airport, base, rosterProfile, ruleSet, scheduleDataset, scheduledLeg } from "./schema.ts";

export interface GeneratorRequest {
  airlineIcao: string;
  familyId: string;
  baseCode: string;
}

export interface GeneratorData {
  base: Base;
  legs: WeeklyLeg[];
  /** The Monday of the week the schedule was taken from. */
  firstMonday: string;
  limits: RuleSetLimits;
  dutyTimes: DutyTimes;
  style: TripStyle;
  targets: RosterTargets;
  confidence: Record<Confidence, number>;
  airlineIata: string;
  baseName: string;
  ruleSetName: string;
  rosterType: string;
}

/**
 * Everything the engine needs for one airline, family and base. Undefined if there is no such choice.
 * Draft airlines are left out unless asked for, which only the admin tool does.
 */
export async function loadGeneratorData(
  db: Database,
  { airlineIcao, familyId, baseCode }: GeneratorRequest,
  { includeDrafts = false } = {},
): Promise<GeneratorData | undefined> {
  const [found] = await db
    .select({
      airlineIata: airline.iata,
      baseName: base.name,
      baseAirports: base.airports,
      rosterType: rosterProfile.rosterType,
      profile: rosterProfile.profile,
      ruleSetName: ruleSet.name,
      limits: ruleSet.limits,
      datasetId: scheduleDataset.id,
      firstMonday: scheduleDataset.weekStart,
    })
    .from(base)
    .innerJoin(airline, eq(airline.icao, base.airlineIcao))
    .innerJoin(
      rosterProfile,
      and(eq(rosterProfile.airlineIcao, base.airlineIcao), eq(rosterProfile.familyId, base.familyId)),
    )
    .innerJoin(ruleSet, eq(ruleSet.id, rosterProfile.ruleSetId))
    .innerJoin(scheduleDataset, eq(scheduleDataset.id, latestDatasetId(airline.icao)))
    .where(
      and(
        includeDrafts ? undefined : eq(airline.status, "live"),
        eq(base.airlineIcao, airlineIcao),
        eq(base.familyId, familyId),
        eq(base.code, baseCode),
      ),
    );
  if (!found) return undefined;

  const origin = alias(airport, "origin");
  const destination = alias(airport, "destination");
  const place = (a: typeof origin | typeof destination) => ({
    icao: a.icao,
    iata: a.iata,
    timeZone: a.timeZone,
  });
  const legs = await db
    .select({
      flightNumber: scheduledLeg.flightNumber,
      origin: place(origin),
      destination: place(destination),
      departureLocal: scheduledLeg.departureLocal,
      blockMinutes: scheduledLeg.blockMinutes,
      daysOfWeek: scheduledLeg.daysOfWeek,
      familyId: scheduledLeg.familyId,
      aircraftType: scheduledLeg.aircraftTypeIcao,
    })
    .from(scheduledLeg)
    .innerJoin(origin, eq(origin.icao, scheduledLeg.originIcao))
    .innerJoin(destination, eq(destination.icao, scheduledLeg.destinationIcao))
    .where(and(eq(scheduledLeg.datasetId, found.datasetId), eq(scheduledLeg.familyId, familyId)));

  const home: Airport | undefined = legs.find((l) => found.baseAirports.includes(l.origin.icao))?.origin;
  if (!home) return undefined;
  return {
    base: { code: baseCode, timeZone: home.timeZone, airports: found.baseAirports },
    legs,
    firstMonday: found.firstMonday,
    limits: found.limits,
    ...engineSettings(profileSchema.parse(found.profile)),
    confidence: countConfidence(found.profile),
    airlineIata: found.airlineIata,
    baseName: found.baseName,
    ruleSetName: found.ruleSetName,
    rosterType: found.rosterType,
  };
}
