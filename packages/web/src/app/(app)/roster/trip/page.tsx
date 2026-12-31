import { formatDuration, summariseTrip } from "@crosswind/domain";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DutyCard } from "@/components/duty-card";
import { RosterSource } from "@/components/roster-source";
import { TotalsStrip } from "@/components/totals-strip";
import { rosterFromParams } from "@/server/roster";

export const metadata: Metadata = { title: "Trip" };

export default async function TripPage({ searchParams }: PageProps<"/roster/trip">) {
  const { choice, query, data, result } = await rosterFromParams(searchParams);
  const number = Number((await searchParams).trip);
  const trip = result?.roster.trips[number - 1];
  if (!trip) redirect(`/roster?${query}`);
  const summary = summariseTrip(trip, data.base);

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-space-4">
        <div className="flex flex-col gap-space-2">
          <p className="text-data-sm text-ink-muted uppercase">
            {data.airlineIata} {choice.family} {choice.base} trip {number}
          </p>
          <h1 className="text-display">{summary.days}-day trip</h1>
        </div>
        <Link
          href={`/roster?${query}`}
          className="text-body-strong inline-flex min-h-12 items-center rounded-md border border-line px-space-6"
        >
          Back to roster
        </Link>
      </header>

      <TotalsStrip
        totals={[
          ["Block", formatDuration(summary.blockMinutes)],
          ["Duty", formatDuration(summary.dutyMinutes)],
          ["Legs", String(summary.legs)],
          ["Nights away", String(summary.nightsAway)],
        ]}
      />

      {trip.duties.map((duty, i) => {
        const dutySummary = summary.duties[i];
        return (
          dutySummary && (
            <DutyCard
              key={duty.report}
              id={`duty-${String(i + 1)}`}
              duty={duty}
              summary={dutySummary}
              familyName={choice.family.toUpperCase()}
            />
          )
        );
      })}

      <RosterSource data={data} />
    </>
  );
}
