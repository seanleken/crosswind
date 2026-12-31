import { randomInt } from "node:crypto";
import { loadGeneratorData } from "@crosswind/db";
import { formatDuration, generateTrip, summariseTrip } from "@crosswind/domain";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";
import { DutyCard } from "@/components/duty-card";
import { GenerateForm } from "@/components/generate-form";
import { getDb } from "@/server/db";

export const metadata: Metadata = { title: "Trip" };

const choice = z.string().regex(/^[A-Za-z0-9-]{1,20}$/);
const paramsSchema = z.object({
  airline: choice,
  family: choice,
  base: choice,
  seed: z.coerce.number().int().min(0).max(0xffffffff).optional(),
});

const rosterTypes: Record<string, string> = { "seniority-trip-lines": "Seniority trip lines" };

export default async function TripPage({ searchParams }: PageProps<"/trip">) {
  const params = paramsSchema.safeParse(await searchParams);
  if (!params.success) redirect("/generate");
  const { airline, family, base, seed } = params.data;
  const choiceQuery = { airline, family, base };

  if (seed === undefined) {
    const query = new URLSearchParams({ ...choiceQuery, seed: String(randomInt(2 ** 32)) });
    redirect(`/trip?${query.toString()}`);
  }

  const data = await loadGeneratorData(getDb(), { airlineIcao: airline, familyId: family, baseCode: base });
  if (!data) redirect("/generate");

  const trip = generateTrip({ ...data, seed });
  const back = `/generate?${new URLSearchParams(choiceQuery).toString()}`;

  if (!trip) {
    return (
      <div className="flex flex-col items-start gap-space-4">
        <h1 className="text-title">No legal trip found</h1>
        <p className="text-body text-ink-muted">
          The schedule has no trip from {data.baseName} that fits the duty limits. Try another base.
        </p>
        <Link
          href={back}
          className="text-body-strong inline-flex min-h-12 items-center rounded-md bg-accent px-space-6 text-on-accent"
        >
          Choose another base
        </Link>
      </div>
    );
  }

  const summary = summariseTrip(trip, data.base);
  const totals = [
    ["Block", formatDuration(summary.blockMinutes)],
    ["Duty", formatDuration(summary.dutyMinutes)],
    ["Legs", String(summary.legs)],
    ["Nights away", String(summary.nightsAway)],
  ];

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-space-4">
        <div className="flex flex-col gap-space-2">
          <p className="text-data-sm text-ink-muted uppercase">
            {data.airlineIata} {family} {base}
          </p>
          <h1 className="text-display">{summary.days}-day trip</h1>
        </div>
        <div className="flex flex-wrap items-center gap-space-6">
          <Link href={back} className="text-body inline-flex min-h-11 items-center text-ink-muted underline">
            Change base
          </Link>
          <GenerateForm {...choiceQuery} label="Generate another" />
        </div>
      </header>

      <dl aria-label="Totals" className="grid grid-cols-2 gap-space-3 lg:grid-cols-4">
        {totals.map(([label, value]) => (
          <div key={label} className="flex flex-col gap-space-2 rounded-md border border-line p-space-4">
            <dt className="text-label">{label}</dt>
            <dd className="text-data-lg">{value}</dd>
          </div>
        ))}
      </dl>

      {trip.duties.map((duty, i) => {
        const dutySummary = summary.duties[i];
        return (
          dutySummary && (
            <DutyCard key={duty.report} duty={duty} summary={dutySummary} familyName={family.toUpperCase()} />
          )
        );
      })}

      <p className="text-data-sm text-ink-muted">
        {rosterTypes[data.rosterType] ?? data.rosterType}. {data.ruleSetName} duty limits.
      </p>
    </>
  );
}
