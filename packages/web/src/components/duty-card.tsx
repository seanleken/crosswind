import {
  formatDuration,
  formatLocal,
  formatZulu,
  minutesBetween,
  weekdayAt,
  type Airport,
  type Duty,
  type DutySummary,
  type TripLeg,
} from "@crosswind/domain";
import { Figure } from "./figure";
import { plural, weekdayName } from "./labels";

function LegRow({ leg, familyName }: { leg: TripLeg; familyName: string }) {
  return (
    <li className="flex flex-wrap items-center gap-x-space-4 gap-y-space-2 rounded-md border border-line px-5 py-3.5 lg:grid lg:grid-cols-[6rem_1fr_9.5rem_4rem_4rem]">
      <span className="text-data font-medium">{leg.flightNumber}</span>
      <span className="text-title max-lg:order-first max-lg:w-full">
        {leg.origin.iata} <span className="font-normal text-ink-muted">to</span> {leg.destination.iata}
      </span>
      <span className="text-data">
        {formatZulu(leg.departure)} – {formatZulu(leg.arrival)}
      </span>
      <span className="text-data text-ink-muted">{formatDuration(minutesBetween(leg.departure, leg.arrival))}</span>
      <span className="text-data text-ink-muted">{leg.aircraftType ?? familyName}</span>
    </li>
  );
}

/** `Wed 0130Z (Tue 1730L LAX)`: the day can differ between the two. */
function reportTime(report: string, at: Airport): string {
  const day = (timeZone: string) => weekdayName(weekdayAt(report, timeZone));
  return `${day("UTC")} ${formatZulu(report)} (${day(at.timeZone)} ${formatLocal(report, at.timeZone, at.iata)})`;
}

interface DutyCardProps {
  id?: string | undefined;
  duty: Duty;
  summary: DutySummary;
  /** Day of the roster and of the trip, such as "Tue 2 · Day 1". */
  heading: string;
  /** The next duty of the trip. Undefined after the last. */
  next: Duty | undefined;
  /** Shown when the source does not say which aircraft in the family it is. */
  familyName: string;
}

export function DutyCard({ id, duty, summary, heading, next, familyName }: DutyCardProps) {
  const from = duty.legs[0]?.origin;
  const to = duty.legs.at(-1)?.destination;
  if (!from || !to) return null;
  return (
    <section id={id} aria-label={heading} className="flex flex-col gap-space-6 rounded-lg bg-surface p-space-4 md:p-7">
      <div className="flex flex-wrap gap-x-10 gap-y-space-4">
        <div className="flex flex-col gap-1.5 max-sm:w-full">
          <h2 className="text-label">{heading}</h2>
          <span className="text-data-code text-duty-flight">FLT</span>
        </div>
        <dl className="flex flex-wrap gap-x-10 gap-y-space-4">
          <Figure label="Report" value={formatZulu(duty.report)} detail={formatLocal(duty.report, from.timeZone, from.iata)} />
          <Figure label="Release" value={formatZulu(duty.release)} detail={formatLocal(duty.release, to.timeZone, to.iata)} />
          <Figure label="FDP" value={formatDuration(summary.dutyMinutes)} />
          <Figure label="Block" value={formatDuration(summary.blockMinutes)} detail={plural(duty.legs.length, "leg")} />
        </dl>
      </div>
      <ul aria-label={`${heading} flights`} className="flex flex-col gap-space-2">
        {duty.legs.map((leg) => (
          <LegRow key={leg.departure} leg={leg} familyName={familyName} />
        ))}
      </ul>
      <p className="text-data-sm text-ink-muted uppercase">
        {next && summary.restMinutes !== undefined
          ? `Layover ${to.iata} ${formatDuration(summary.restMinutes)} · Next report ${reportTime(next.report, to)}`
          : "Trip ends at base"}
      </p>
    </section>
  );
}
