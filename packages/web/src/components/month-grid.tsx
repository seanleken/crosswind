import { formatDuration, formatLocal, formatZulu, type Base, type Duty, type Roster, type RosterDay, type TripSummary } from "@crosswind/domain";
import Link from "next/link";
import { Fragment, type CSSProperties } from "react";
import { dayLabel, plural } from "@/components/labels";

type TripDay = Exclude<RosterDay, { kind: "off" }>;
type TripHref = (trip: number, day?: number) => string;

const legend = [
  { code: "FLT", colour: "text-duty-flight", meaning: "Flying duty" },
  { code: "LAY", colour: "text-ink-muted", meaning: "Layover, no report" },
  { code: "OFF", colour: "text-duty-off", meaning: "Day off" },
];

function Legend() {
  return (
    <ul aria-label="Duty codes" className="flex flex-wrap gap-x-space-6 gap-y-space-2">
      {legend.map(({ code, colour, meaning }) => (
        <li key={code} className="flex items-baseline gap-space-2">
          <span className={`text-data font-medium ${colour}`}>{code}</span>
          <span className="text-body text-ink-muted">{meaning}</span>
        </li>
      ))}
    </ul>
  );
}

/** UTC, then the time at base, which is what the day in the grid goes by. */
function Time({ instant, base }: { instant: string; base: Base }) {
  return (
    <span className="text-data-sm flex flex-col whitespace-nowrap">
      {formatZulu(instant)}
      <span className="text-ink-muted">{formatLocal(instant, base.timeZone, base.code)}</span>
    </span>
  );
}

const airportsOf = (duty: Duty) => [duty.legs[0]?.origin.iata, ...duty.legs.map((l) => l.destination.iata)];

function DayDetail({ day, roster, base }: { day: TripDay; roster: Roster; base: Base }) {
  if (day.kind === "layover") {
    return (
      <>
        <span className="text-data-code text-ink-muted">LAY</span>
        <span className="text-data-sm">{day.airport.iata}</span>
        <span className="text-data-sm text-ink-muted">No report</span>
      </>
    );
  }
  const code = <span className="text-data-code text-duty-flight">FLT</span>;
  const all = roster.trips[day.trip]?.duties ?? [];
  if (day.kind === "release") {
    const duty = all[day.duty];
    return duty ? (
      <>
        {code}
        <Time instant={duty.release} base={base} />
        <span className="text-data-sm text-ink-muted">Release {airportsOf(duty).at(-1)}</span>
      </>
    ) : null;
  }
  return day.duties.flatMap((i) => all[i] ?? []).map((duty, i) => (
    <Fragment key={duty.report}>
      {/* A second duty lines up under the first, past the day's name. */}
      {i > 0 && <span className="xl:hidden" />}
      {code}
      <Time instant={duty.report} base={base} />
      <span className="text-data-sm text-ink-muted">{airportsOf(duty).join(" ")}</span>
    </Fragment>
  ));
}

interface NumberedDay {
  day: RosterDay;
  /** Day of the roster, counting from 1. */
  number: number;
}

/** Splits a week into days off and runs of days on the same trip. */
function blocksOf(week: NumberedDay[]): NumberedDay[][] {
  const blocks: NumberedDay[][] = [];
  for (const item of week) {
    const last = blocks.at(-1);
    const before = last?.at(-1)?.day;
    if (last && before && before.kind !== "off" && item.day.kind !== "off" && before.trip === item.day.trip) {
      last.push(item);
    } else {
      blocks.push([item]);
    }
  }
  return blocks;
}

interface MonthGridProps {
  days: RosterDay[];
  roster: Roster;
  trips: TripSummary[];
  base: Base;
  /** `trip` counts from 0, `day` is a day of the trip from 1. */
  tripHref: TripHref;
}

/**
 * Four weeks, each trip drawn as one block. Seven days across on a wide screen. On a narrow one a
 * trip takes the full width with its days stacked.
 */
export function MonthGrid({ days, roster, trips, base, tripHref }: MonthGridProps) {
  const numbered = days.map((day, i): NumberedDay => ({ day, number: i + 1 }));
  return (
    <>
      <Legend />
      {[0, 1, 2, 3].map((week) => {
        const title = `Week ${String(week + 1)}`;
        return (
          <section key={week} aria-label={title} className="flex flex-col gap-space-3">
            <h2 className="text-label">{title}</h2>
            <div className="grid grid-cols-2 gap-space-3 sm:grid-cols-4 xl:grid-cols-7">
              {blocksOf(numbered.slice(week * 7, week * 7 + 7)).map((block) => {
                const [first] = block;
                if (!first) return null;
                if (first.day.kind === "off") {
                  return (
                    <div
                      key={first.number}
                      data-day={first.number}
                      className="flex flex-col gap-space-2 rounded-md border border-line p-space-4 xl:min-h-[148px]"
                    >
                      <span className="text-data-sm text-ink-muted uppercase">
                        {dayLabel(first.day.weekday, first.number)}
                      </span>
                      <span className="text-data-code text-duty-off">OFF</span>
                    </div>
                  );
                }
                const { trip, tripDay } = first.day;
                const summary = trips[trip];
                const heading = [
                  `Trip ${String(trip + 1)}`,
                  ...(tripDay > 1
                    ? ["continued"]
                    : summary
                      ? [
                          plural(summary.days, "day"),
                          // A single day is too narrow for the rest.
                          ...(block.length > 1 ? [`${formatDuration(summary.blockMinutes)} block`] : []),
                        ]
                      : []),
                ].join(" · ");
                return (
                  <section
                    key={first.number}
                    aria-label={heading}
                    style={{ "--days": block.length } as CSSProperties}
                    className="col-span-full flex flex-col overflow-hidden rounded-md bg-surface xl:col-[span_var(--days)]"
                  >
                    <h3 className="border-b border-line">
                      <Link
                        href={tripHref(trip)}
                        className="text-label flex min-h-11 items-center px-space-4 py-space-1 hover:bg-surface-raised"
                      >
                        {heading}
                      </Link>
                    </h3>
                    <ol className="grid flex-1 divide-line max-xl:divide-y xl:grid-cols-[repeat(var(--days),minmax(0,1fr))] xl:divide-x">
                      {block.map(({ day, number }) =>
                        day.kind === "off" ? null : (
                          <li key={number} data-day={number} className="flex flex-col">
                            <Link
                              href={tripHref(trip, day.kind === "release" ? summary?.duties[day.duty]?.day : day.tripDay)}
                              className="grid grow grid-cols-[3.5rem_3rem_4.5rem_1fr] items-baseline gap-space-2 p-space-4 hover:bg-surface-raised xl:flex xl:min-h-[112px] xl:flex-col xl:items-stretch"
                            >
                              <span className="text-data-sm text-ink-muted uppercase">{dayLabel(day.weekday, number)}</span>
                              <DayDetail day={day} roster={roster} base={base} />
                            </Link>
                          </li>
                        ),
                      )}
                    </ol>
                  </section>
                );
              })}
            </div>
          </section>
        );
      })}
    </>
  );
}
