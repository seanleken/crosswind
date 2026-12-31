import { ROSTER_DAYS, type DutyTimes, type RosterTargets, type TripStyle } from "@crosswind/domain";
import { z } from "zod";
import type { ProfileInput } from "./profile.ts";

/** A curated value. Only a design choice may go without a source. */
const curated = <T extends z.ZodType>(value: T) =>
  z
    .strictObject({
      value,
      confidence: z.enum(["evidenced", "estimated", "assumed"]),
      source: z.string().min(1).nullable(),
      note: z.string().min(1),
    })
    .refine((v) => v.source !== null || v.confidence === "assumed", {
      path: ["source"],
      error: "Needs a source, or the confidence must be assumed",
    });

const range = (item: z.ZodNumber) =>
  z.tuple([item, item]).refine(([low, high]) => low <= high, "The first number must not be above the second");
const positive = z.number().positive();
const count = z.int().min(0);
const share = z.number().min(0).max(1);
const bySeniority = <T extends z.ZodType>(value: T) =>
  z.strictObject({ junior: value, mid: value, senior: value });

const base = z.strictObject({
  code: z.string().regex(/^[A-Z]{3}$/),
  name: z.string().min(1),
  airports: z
    .array(z.strictObject({ iata: z.string().regex(/^[A-Z]{3}$/), icao: z.string().regex(/^[A-Z]{4}$/) }))
    .min(1),
});

/** One roster type so far. Slices 8 to 10 add the others. */
export const profileSchema = z.strictObject({
  $comment: z.string().optional(),
  airline: z.strictObject({ icao: z.string(), iata: z.string(), name: z.string() }),
  aircraftFamily: z.string(),
  rosterType: z.literal("seniority-trip-lines"),
  ruleSet: z.string(),
  bases: curated(
    z
      .array(base)
      .min(1)
      .refine((bases) => new Set(bases.map((b) => b.code)).size === bases.length, "Base codes must be unique"),
  ),
  lineValue: z.strictObject({
    alvRangeHours: curated(range(positive)),
    targetAlvHours: curated(positive),
    lineWindowHours: curated(positive),
    maxLineHours: curated(positive),
    periodScaling: curated(z.string()),
    averageDailyGuaranteeMinutes: curated(count),
  }),
  trips: z.strictObject({
    lengthDays: curated(range(z.int().positive())),
    creditPerDutyDayHours: curated(range(positive)),
    legsPerDutyDay: curated(range(z.int().positive())),
    lengthWeights: curated(z.record(z.string().regex(/^[1-9]$/), z.number().min(0))),
    maxSitHours: curated(positive),
    maxLayoverHours: curated(positive),
  }),
  daysOff: z.strictObject({
    regularLinePerPeriod: curated(range(count)),
    reserveLinePerPeriod: curated(range(count)),
    minBetweenTrips: curated(count),
  }),
  standby: z.strictObject({
    kind: curated(z.literal("short-call")),
    windowMaxHours: curated(positive),
    callToReportHours: curated(positive),
    maxShortCallsPerPeriod: curated(count),
    minConsecutiveOnCallDays: curated(count),
    standbyDaysBySeniority: curated(bySeniority(count)),
    callOutProbability: curated(share),
  }),
  seniorityEffects: curated(
    bySeniority(z.strictObject({ weekendDaysOffShare: share, earlyReportShare: share })),
  ),
  earlyReportBeforeHour: curated(z.int().min(0).max(24)),
  dutyTimes: z.strictObject({
    reportBeforeDepartureMinutes: curated(count),
    releaseAfterArrivalMinutes: curated(count),
    minTurnaroundMinutes: curated(count),
  }),
});

export type RosterProfile = z.infer<typeof profileSchema>;

/** The profile's figures are for a bid period of about 30 days. */
const PERIOD_DAYS = 30;

export type Confidence = "evidenced" | "estimated" | "assumed";

/** How many of a profile's values have each level of confidence. */
export function countConfidence(profile: unknown): Record<Confidence, number> {
  const counts = { evidenced: 0, estimated: 0, assumed: 0 };
  const visit = (node: unknown): void => {
    if (typeof node !== "object" || node === null) return;
    if ("confidence" in node && "value" in node) {
      const level = node.confidence;
      if (level === "evidenced" || level === "estimated" || level === "assumed") counts[level] += 1;
      return;
    }
    Object.values(node).forEach(visit);
  };
  visit(profile);
  return counts;
}

/** The profile's values in the form the engine takes. */
export function engineSettings(profile: RosterProfile): {
  dutyTimes: DutyTimes;
  style: TripStyle;
  targets: RosterTargets;
} {
  const { trips, dutyTimes, lineValue, daysOff } = profile;
  const scale = ROSTER_DAYS / PERIOD_DAYS;
  const target = lineValue.targetAlvHours.value;
  const window = lineValue.lineWindowHours.value;
  const creditMinutes = (hours: number) => Math.round(hours * 60 * scale);
  const [fewestOff, mostOff] = daysOff.regularLinePerPeriod.value;
  const minDaysOff = Math.ceil(fewestOff * scale);
  const [shortest, longest] = trips.lengthDays.value;
  return {
    dutyTimes: {
      reportBeforeDepartureMinutes: dutyTimes.reportBeforeDepartureMinutes.value,
      releaseAfterArrivalMinutes: dutyTimes.releaseAfterArrivalMinutes.value,
      minTurnaroundMinutes: dutyTimes.minTurnaroundMinutes.value,
    },
    style: {
      lengthWeights: Object.entries(trips.lengthWeights.value)
        .map(([days, weight]) => ({ days: Number(days), weight }))
        .filter(({ days }) => days >= shortest && days <= longest),
      legsPerDutyDay: trips.legsPerDutyDay.value,
      maxSitMinutes: trips.maxSitHours.value * 60,
      maxLayoverMinutes: trips.maxLayoverHours.value * 60,
    },
    targets: {
      creditMinutes: {
        min: creditMinutes(target - window),
        target: creditMinutes(target),
        max: creditMinutes(Math.min(target + window, lineValue.maxLineHours.value)),
      },
      averageDailyGuaranteeMinutes: lineValue.averageDailyGuaranteeMinutes.value,
      daysOff: { min: minDaysOff, max: Math.max(minDaysOff, Math.floor(mostOff * scale)) },
      minDaysOffBetweenTrips: daysOff.minBetweenTrips.value,
      earlyReportBefore: profile.earlyReportBeforeHour.value * 60,
      seniority: profile.seniorityEffects.value,
    },
  };
}

/** Validates a profile file. The error names every failing field. */
export function parseProfile(input: unknown): ProfileInput {
  const result = profileSchema.safeParse(input);
  if (!result.success) {
    const issues = result.error.issues.map((i) => `- ${i.path.join(".") || "(file)"}: ${i.message}`);
    throw new Error(`The profile is not valid. Nothing was changed.\n${issues.join("\n")}`);
  }
  const { airline, aircraftFamily, rosterType, ruleSet, bases } = result.data;
  return {
    airlineIcao: airline.icao,
    familyId: aircraftFamily,
    rosterType,
    ruleSetId: ruleSet,
    bases: bases.value.map((b) => ({ code: b.code, name: b.name, airports: b.airports.map((a) => a.icao) })),
    profile: result.data,
  };
}
