import type { GeneratorData } from "@crosswind/db";
import {
  formatDuration,
  formatLocal,
  formatZulu,
  summariseRoster,
  type Roster,
  type RosterDay,
} from "@crosswind/domain";

const WEEKDAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

/** A roster as plain text, one line per day and one per leg. */
export function printRoster(roster: Roster, data: GeneratorData): string {
  const summary = summariseRoster(roster, data.base, data.targets);
  const dayLines = (day: RosterDay, index: number): string[] => {
    const label = `${String(index + 1).padStart(2)} ${WEEKDAYS[day.weekday - 1] ?? ""}`;
    if (day.kind === "off") return [`${label}  OFF`];
    if (day.kind === "layover") return [`${label}  LAY  ${day.airport.iata}, no report`];
    const all = roster.trips[day.trip]?.duties ?? [];
    if (day.kind === "release") return [`${label}  FLT  release ${formatZulu(all[day.duty]?.release ?? "")}`];
    return day.duties.flatMap((i) => all[i] ?? []).flatMap((duty, i) => [
      `${i === 0 ? label : " ".repeat(label.length)}  FLT  report ${formatZulu(duty.report)}  release ${formatZulu(duty.release)}`,
      ...duty.legs.map(
        (l) =>
          `          ${l.flightNumber.padEnd(7)} ${l.origin.iata} to ${l.destination.iata}  ${formatZulu(l.departure)} ${formatZulu(l.arrival)}  (${formatLocal(l.departure, l.origin.timeZone, l.origin.iata)})  ${l.aircraftType ?? ""}`,
      ),
    ]);
  };
  return [
    ...summary.days.flatMap(dayLines),
    "",
    `Credit ${formatDuration(summary.creditMinutes)}  Block ${formatDuration(summary.blockMinutes)}  Duty ${formatDuration(summary.dutyMinutes)}`,
    `Legs ${String(summary.legs)}  Days off ${String(summary.daysOff)}  Nights away ${String(summary.nightsAway)}`,
  ].join("\n");
}
