import { formatZulu, type Roster, type RosterDay } from "@crosswind/domain";
import Link from "next/link";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const tile = "flex min-h-[124px] flex-col gap-space-2 rounded-md bg-surface p-space-4";

interface DayTileProps {
  day: RosterDay;
  number: number;
  roster: Roster;
  tripHref: (trip: number, duty: number | undefined) => string;
}

function DayTile({ day, number, roster, tripHref }: DayTileProps) {
  const date = (
    <span className="text-data-sm text-ink-muted uppercase">
      {WEEKDAYS[day.weekday - 1]} {number}
    </span>
  );
  if (day.kind === "off") {
    return (
      <div className={tile}>
        {date}
        <span className="text-data-code text-duty-off">OFF</span>
      </div>
    );
  }
  const duty = day.duty === undefined ? undefined : roster.trips[day.trip]?.duties[day.duty];
  const airports = duty && [duty.legs[0]?.origin.iata, ...duty.legs.map((l) => l.destination.iata)];
  return (
    <Link href={tripHref(day.trip, day.duty)} className={`${tile} hover:bg-surface-raised`}>
      {date}
      <span className="text-data-code text-duty-flight">FLT</span>
      <span className="text-data-sm">{duty ? formatZulu(duty.report) : "Away, no report"}</span>
      {airports && <span className="text-data-sm text-ink-muted">{airports.join(" ")}</span>}
    </Link>
  );
}

interface MonthGridProps {
  days: RosterDay[];
  roster: Roster;
  tripHref: DayTileProps["tripHref"];
}

/** Four weeks of day tiles. Seven across on a wide screen, wrapping within each week on a narrow one. */
export function MonthGrid({ days, roster, tripHref }: MonthGridProps) {
  return [0, 1, 2, 3].map((week) => {
    const title = `Week ${String(week + 1)}`;
    return (
      <section key={week} aria-label={title} className="flex flex-col gap-space-3">
        <h2 className="text-label">{title}</h2>
        <ol className="grid grid-cols-2 gap-space-3 sm:grid-cols-4 xl:grid-cols-7">
          {days.slice(week * 7, week * 7 + 7).map((day, i) => (
            <li key={day.date} className="flex flex-col *:grow">
              <DayTile day={day} number={week * 7 + i + 1} roster={roster} tripHref={tripHref} />
            </li>
          ))}
        </ol>
      </section>
    );
  });
}
