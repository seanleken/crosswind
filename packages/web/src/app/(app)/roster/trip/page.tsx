import { formatDuration } from "@crosswind/domain";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DutyCard } from "@/components/duty-card";
import { dayLabel } from "@/components/labels";
import { RosterSource } from "@/components/roster-source";
import { TotalsStrip } from "@/components/totals-strip";
import { rosterFromParams } from "@/server/roster";

export const metadata: Metadata = { title: "Trip" };

export default async function TripPage({ searchParams }: PageProps<"/roster/trip">) {
  const { choice, query, data, result } = await rosterFromParams(searchParams);
  const number = Number((await searchParams).trip);
  const trip = result?.roster.trips[number - 1];
  const summary = result?.summary.trips[number - 1];
  if (!trip || !summary) redirect(`/roster?${query}`);

  const days = result.summary.days.flatMap((day, i) =>
    day.kind !== "off" && day.trip === number - 1 ? [{ ...day, label: dayLabel(day.weekday, i + 1) }] : [],
  );
  const dates = [...new Set([days[0]?.label, days.at(-1)?.label])].join(" to ");
  const from = trip.duties[0]?.legs[0]?.origin.iata;
  const to = trip.duties.at(-1)?.legs.at(-1)?.destination.iata;

  return (
    <>
      <header className="flex flex-col items-start gap-space-2">
        <Link
          href={`/roster?${query}`}
          className="text-body inline-flex min-h-11 items-center text-ink-muted underline"
        >
          Back to 28-day roster
        </Link>
        <p className="text-data-sm text-ink-muted uppercase">
          Trip {number} of {result.roster.trips.length} · {dates} · {from} to {to}
        </p>
        <h1 className="text-display">Trip {number}</h1>
      </header>

      <TotalsStrip
        totals={[
          ["Block", formatDuration(summary.blockMinutes)],
          ["Duty", formatDuration(summary.dutyMinutes)],
          ["Legs", String(summary.legs)],
          ["Days", String(summary.days)],
          ["Nights away", String(summary.nightsAway)],
        ]}
      />

      {days.map((day) => {
        const id = `day-${String(day.tripDay)}`;
        const heading = `${day.label} · Day ${String(day.tripDay)}`;
        if (day.kind === "layover") {
          return (
            <section
              key={id}
              id={id}
              aria-label={heading}
              className="flex flex-wrap items-center gap-x-space-6 gap-y-space-2 rounded-lg border border-line px-space-4 py-5 md:px-7"
            >
              <h2 className="text-label">{heading}</h2>
              <span className="text-data-code text-ink-muted">LAY</span>
              <p className="text-body text-ink-muted">Layover in {day.airport.iata}. No report.</p>
            </section>
          );
        }
        // The day a late duty is released is already on that duty's card.
        if (day.kind === "release") return null;
        return day.duties.map((index, i) => {
          const duty = trip.duties[index];
          const dutySummary = summary.duties[index];
          if (!duty || !dutySummary) return null;
          return (
            <DutyCard
              key={index}
              // Links to the day lead to its first duty.
              id={i === 0 ? id : undefined}
              duty={duty}
              summary={dutySummary}
              heading={day.duties.length > 1 ? `${heading} · Duty ${String(i + 1)}` : heading}
              next={trip.duties[index + 1]}
              familyName={choice.family.toUpperCase()}
            />
          );
        });
      })}

      <RosterSource data={data} />
    </>
  );
}
