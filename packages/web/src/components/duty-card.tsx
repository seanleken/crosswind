import {
  formatDuration,
  formatLocal,
  formatZulu,
  minutesBetween,
  type Airport,
  type Duty,
  type DutySummary,
  type TripLeg,
} from "@crosswind/domain";
import { Figure } from "./figure";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function Time({ instant, airport }: { instant: string; airport: Airport }) {
  return (
    <span className="flex flex-col">
      <span className="text-data">{formatZulu(instant)}</span>
      <span className="text-data-sm text-ink-muted">
        {formatLocal(instant, airport.timeZone, airport.iata)}
      </span>
    </span>
  );
}

function LegRow({ leg, familyName }: { leg: TripLeg; familyName: string }) {
  return (
    <li className="grid grid-cols-2 items-center gap-space-4 rounded-md border border-line px-5 py-[18px] lg:grid-cols-[5rem_1fr_6rem_6rem_4rem_6rem]">
      <span className="text-data">{leg.flightNumber}</span>
      <span className="text-title">
        {leg.origin.iata} <span className="text-ink-muted">to</span> {leg.destination.iata}
      </span>
      <Time instant={leg.departure} airport={leg.origin} />
      <Time instant={leg.arrival} airport={leg.destination} />
      <span className="text-data">{formatDuration(minutesBetween(leg.departure, leg.arrival))}</span>
      <span className="text-data text-ink-muted">{leg.aircraftType ?? familyName}</span>
    </li>
  );
}

interface DutyCardProps {
  id: string;
  duty: Duty;
  summary: DutySummary;
  /** Shown when the source does not say which aircraft in the family it is. */
  familyName: string;
}

export function DutyCard({ id, duty, summary, familyName }: DutyCardProps) {
  const from = duty.legs[0]?.origin;
  const to = duty.legs.at(-1)?.destination;
  if (!from || !to) return null;
  const heading = `Day ${String(summary.day)}`;
  return (
    <section id={id} aria-label={heading} className="flex flex-col gap-space-6 rounded-lg bg-surface p-space-4 md:p-7">
      <header className="flex items-baseline gap-space-3">
        <h2 className="text-title">{heading}</h2>
        <span className="text-data-sm text-ink-muted uppercase">{WEEKDAYS[summary.weekday - 1]}</span>
        <span className="text-data-code ml-auto text-duty-flight">FLT</span>
      </header>
      <dl className="flex flex-wrap gap-space-8">
        <Figure label="Report" value={formatZulu(duty.report)} detail={formatLocal(duty.report, from.timeZone, from.iata)} />
        <Figure label="Release" value={formatZulu(duty.release)} detail={formatLocal(duty.release, to.timeZone, to.iata)} />
        <Figure label="FDP" value={formatDuration(summary.dutyMinutes)} />
        <Figure label="Block" value={formatDuration(summary.blockMinutes)} />
      </dl>
      <ul aria-label={`${heading} flights`} className="flex flex-col gap-space-2">
        {duty.legs.map((leg) => (
          <LegRow key={leg.departure} leg={leg} familyName={familyName} />
        ))}
      </ul>
      {summary.restMinutes !== undefined && (
        <p className="text-data-sm text-ink-muted">
          Layover {to.iata} {formatDuration(summary.restMinutes)}
        </p>
      )}
    </section>
  );
}
