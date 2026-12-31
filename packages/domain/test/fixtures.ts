import type { Airport, Base, DutyTimes, RosterTargets, RuleSetLimits, TripStyle, WeeklyLeg } from "../src/index.ts";
import ruleSet from "../../../seed/rule-sets/faa-part-117.json" with { type: "json" };

export const limits: RuleSetLimits = ruleSet.limits;
export const dutyTimes: DutyTimes = {
  reportBeforeDepartureMinutes: 60,
  releaseAfterArrivalMinutes: 30,
  minTurnaroundMinutes: 35,
};
export const style: TripStyle = {
  lengthWeights: [
    { days: 1, weight: 1 },
    { days: 2, weight: 2 },
    { days: 3, weight: 4 },
    { days: 4, weight: 4 },
    { days: 5, weight: 2 },
  ],
  legsPerDutyDay: [2, 4],
  maxSitMinutes: 240,
  maxLayoverMinutes: 1800,
};

export const targets: RosterTargets = {
  creditMinutes: { min: 3700, target: 4260, max: 4820 },
  averageDailyGuaranteeMinutes: 315,
  daysOff: { min: 13, max: 15 },
  minDaysOffBetweenTrips: 1,
  earlyReportBefore: 420,
  seniority: {
    junior: { weekendDaysOffShare: 0.2, earlyReportShare: 0.5 },
    mid: { weekendDaysOffShare: 0.4, earlyReportShare: 0.35 },
    senior: { weekendDaysOffShare: 0.7, earlyReportShare: 0.2 },
  },
};

const airport = (iata: string, timeZone: string): Airport => ({ icao: `X${iata}`, iata, timeZone });
export const airports = {
  HUB: airport("HUB", "America/New_York"),
  TWO: airport("TWO", "America/New_York"),
  MID: airport("MID", "America/Chicago"),
  WST: airport("WST", "America/Los_Angeles"),
  STH: airport("STH", "America/New_York"),
  NTH: airport("NTH", "America/Chicago"),
};
export const hub: Base = { code: "HUB", timeZone: "America/New_York", airports: ["XHUB"] };
export const pair: Base = { code: "PAR", timeZone: "America/New_York", airports: ["XHUB", "XTWO"] };
export const west: Base = { code: "WST", timeZone: "America/Los_Angeles", airports: ["XWST"] };

/** A made-up network: every airport joined to every hub, several times a day, some flights not daily. */
export const network = (() => {
  const { HUB, TWO, MID, WST, STH, NTH } = airports;
  const pairs: [Airport, Airport, number][] = [
    [HUB, MID, 125], [HUB, WST, 290], [HUB, STH, 95], [HUB, NTH, 150],
    [TWO, MID, 140], [TWO, STH, 150], [TWO, NTH, 160], [WST, MID, 235], [WST, NTH, 220],
  ];
  let number = 100;
  return pairs.flatMap(([a, b, block], p) =>
    [[a, b], [b, a]].flatMap(([origin, destination], way) =>
      [6, 9, 12, 15, 18, 21].map((hour, i): WeeklyLeg => {
        if (!origin || !destination) throw new Error("fixture");
        return {
          flightNumber: `EX${String(number++)}`,
          origin,
          destination,
          departureLocal: `${String((hour + ((p + way) % 3)) % 24).padStart(2, "0")}:${String((p * 7 + i * 11 + way * 23) % 60).padStart(2, "0")}`,
          blockMinutes: block,
          daysOfWeek: i % 3 === 2 ? 0b0011111 : 0b1111111,
          familyId: "a320",
          aircraftType: "A320",
        };
      }),
    ),
  );
})();
