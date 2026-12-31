import { formatDuration } from "@crosswind/domain";
import type { Metadata } from "next";
import Link from "next/link";
import { GenerateForm } from "@/components/generate-form";
import { MonthGrid } from "@/components/month-grid";
import { RosterSource } from "@/components/roster-source";
import { TotalsStrip } from "@/components/totals-strip";
import { rosterFromParams } from "@/server/roster";

export const metadata: Metadata = { title: "Roster" };

export default async function RosterPage({ searchParams }: PageProps<"/roster">) {
  const { choice, query, data, result } = await rosterFromParams(searchParams);
  const back = `/generate?${new URLSearchParams({ ...choice }).toString()}`;

  if (!result) {
    return (
      <div className="flex flex-col items-start gap-space-4">
        <h1 className="text-title">No legal roster found</h1>
        <p className="text-body text-ink-muted">
          The schedule from {data.baseName} cannot fill 28 days within the duty limits. Try another base.
        </p>
        <Link
          href={`${back}&step=base`}
          className="text-body-strong inline-flex min-h-12 items-center rounded-md bg-accent px-space-6 text-on-accent"
        >
          Choose another base
        </Link>
      </div>
    );
  }

  const { roster, summary } = result;
  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-space-4">
        <div className="flex flex-col gap-space-2">
          <p className="text-data-sm text-ink-muted uppercase">
            {data.airlineIata} · {choice.family} family · {choice.base} · {choice.seniority} seniority
          </p>
          <h1 className="text-display">28-day roster</h1>
        </div>
        <div className="flex flex-wrap items-center gap-space-6">
          <Link href={back} className="text-body inline-flex min-h-11 items-center text-ink-muted underline">
            Change choices
          </Link>
          <GenerateForm {...choice} label="Regenerate" />
        </div>
      </header>

      <TotalsStrip
        totals={[
          ["Block", formatDuration(summary.blockMinutes)],
          ["Duty", formatDuration(summary.dutyMinutes)],
          ["Legs", String(summary.legs)],
          ["Days off", String(summary.daysOff)],
          ["Nights away", String(summary.nightsAway)],
        ]}
      />

      <MonthGrid
        days={summary.days}
        roster={roster}
        trips={summary.trips}
        base={data.base}
        tripHref={(trip, day) =>
          `/roster/trip?${query}&trip=${String(trip + 1)}${day === undefined ? "" : `#day-${String(day)}`}`
        }
      />

      <RosterSource data={data} />
    </>
  );
}
