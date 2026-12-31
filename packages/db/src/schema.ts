import type { RuleSetLimits } from "@crosswind/domain";
import { eq, sql } from "drizzle-orm";
import {
  check,
  date,
  doublePrecision,
  foreignKey,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  pgView,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";

export * from "./auth-schema.ts";

/** Facts about the installation itself. A migration writes the `health` row that the health page reads. */
export const appMetadata = pgTable("app_metadata", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export const airlineStatus = pgEnum("airline_status", ["draft", "live"]);

// --- Curated: written only from seed/, never by an import.

export const aircraftFamily = pgTable("aircraft_family", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
});

export const aircraftType = pgTable("aircraft_type", {
  icao: text("icao").primaryKey(),
  familyId: text("family_id")
    .notNull()
    .references(() => aircraftFamily.id),
});

export const airline = pgTable("airline", {
  icao: text("icao").primaryKey(),
  iata: text("iata").notNull(),
  name: text("name").notNull(),
  status: airlineStatus("status").notNull().default("draft"),
});

export const ruleSet = pgTable("rule_set", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  limits: jsonb("limits").$type<RuleSetLimits>().notNull(),
});

/** How one airline rosters one family. `profile` is the validated seed file, sources included. */
export const rosterProfile = pgTable(
  "roster_profile",
  {
    airlineIcao: text("airline_icao")
      .notNull()
      .references(() => airline.icao),
    familyId: text("family_id")
      .notNull()
      .references(() => aircraftFamily.id),
    rosterType: text("roster_type").notNull(),
    ruleSetId: text("rule_set_id")
      .notNull()
      .references(() => ruleSet.id),
    profile: jsonb("profile").notNull(),
  },
  (t) => [primaryKey({ columns: [t.airlineIcao, t.familyId] })],
);

/** A crew base: a display code and its airports. */
export const base = pgTable(
  "base",
  {
    airlineIcao: text("airline_icao").notNull(),
    familyId: text("family_id").notNull(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    /** ICAO codes. Not a foreign key: airports arrive with a schedule, bases with a profile. */
    airports: text("airports").array().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.airlineIcao, t.familyId, t.code] }),
    foreignKey({
      columns: [t.airlineIcao, t.familyId],
      foreignColumns: [rosterProfile.airlineIcao, rosterProfile.familyId],
    }).onDelete("cascade"),
  ],
);

// --- Written by schedule imports.

export const airport = pgTable("airport", {
  icao: text("icao").primaryKey(),
  iata: text("iata").notNull(),
  name: text("name").notNull(),
  latitude: doublePrecision("latitude").notNull(),
  longitude: doublePrecision("longitude").notNull(),
  timeZone: text("time_zone").notNull(),
});

export const scheduleDataset = pgTable(
  "schedule_dataset",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    airlineIcao: text("airline_icao")
      .notNull()
      .references(() => airline.icao),
    source: text("source").notNull(),
    licence: text("licence").notNull(),
    /** The Monday and Sunday of the week the timetable was built from. */
    weekStart: date("week_start").notNull(),
    weekEnd: date("week_end").notNull(),
    importedAt: timestamp("imported_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique().on(t.airlineIcao, t.source, t.weekStart)],
);

/** One flight number at one set of times, on the days of the week in its mask. */
export const scheduledLeg = pgTable(
  "scheduled_leg",
  {
    datasetId: integer("dataset_id")
      .notNull()
      .references(() => scheduleDataset.id, { onDelete: "cascade" }),
    /** IATA style, no space: DL1187. */
    flightNumber: text("flight_number").notNull(),
    originIcao: text("origin_icao")
      .notNull()
      .references(() => airport.icao),
    destinationIcao: text("destination_icao")
      .notNull()
      .references(() => airport.icao),
    /** Local at the origin, HH:MM. The airport's time zone gives UTC for any date. */
    departureLocal: text("departure_local").notNull(),
    /** Local at the destination, HH:MM. */
    arrivalLocal: text("arrival_local").notNull(),
    /** Arrival date minus departure date, both local. */
    arrivalDayOffset: smallint("arrival_day_offset").notNull(),
    blockMinutes: integer("block_minutes").notNull(),
    /** Local departure days: Monday is 1, Tuesday 2, Wednesday 4, up to Sunday 64. */
    daysOfWeek: smallint("days_of_week").notNull(),
    validFrom: date("valid_from").notNull(),
    validTo: date("valid_to").notNull(),
    familyId: text("family_id")
      .notNull()
      .references(() => aircraftFamily.id),
    /** Null when the source only supports a family: show the family, not a type. */
    aircraftTypeIcao: text("aircraft_type_icao").references(() => aircraftType.icao),
    /** Registration by local departure date, where the source gave one. */
    registrations: jsonb("registrations").$type<Record<string, string>>().notNull(),
  },
  (t) => [
    primaryKey({
      columns: [
        t.datasetId,
        t.flightNumber,
        t.originIcao,
        t.destinationIcao,
        t.departureLocal,
        t.arrivalLocal,
        t.arrivalDayOffset,
        t.blockMinutes,
      ],
    }),
    check("days_of_week_range", sql`${t.daysOfWeek} between 1 and 127`),
    check("block_minutes_positive", sql`${t.blockMinutes} > 0`),
  ],
);

/** Weekly departures per route and family, derived from the legs. */
export const route = pgView("route").as((qb) =>
  qb
    .select({
      datasetId: scheduledLeg.datasetId,
      airlineIcao: scheduleDataset.airlineIcao,
      familyId: scheduledLeg.familyId,
      originIcao: scheduledLeg.originIcao,
      destinationIcao: scheduledLeg.destinationIcao,
      weeklyDepartures: sql<number>`sum(bit_count(${scheduledLeg.daysOfWeek}::int::bit(7)))::int`.as(
        "weekly_departures",
      ),
    })
    .from(scheduledLeg)
    .innerJoin(scheduleDataset, eq(scheduleDataset.id, scheduledLeg.datasetId))
    .groupBy(
      scheduledLeg.datasetId,
      scheduleDataset.airlineIcao,
      scheduledLeg.familyId,
      scheduledLeg.originIcao,
      scheduledLeg.destinationIcao,
    ),
);
