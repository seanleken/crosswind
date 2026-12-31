import { SENIORITIES, type Seniority } from "@crosswind/domain";
import { listPickerOptions, type PickerOption } from "@crosswind/db";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { GenerateForm } from "@/components/generate-form";
import { OptionTile } from "@/components/option-tile";
import { getDb } from "@/server/db";

export const metadata: Metadata = { title: "New roster" };

function Step({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-space-4">
      <h2 className="text-label">{title}</h2>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-space-3">{children}</ul>
    </section>
  );
}

/** The first option for each distinct value of `key`. */
function distinct(options: PickerOption[], key: keyof PickerOption): PickerOption[] {
  return [...new Map(options.map((o) => [o[key], o])).values()];
}

const seniorityTiles: Record<Seniority, { name: string; detail: string }> = {
  junior: { name: "Junior", detail: "Fewer weekends off, more early reports" },
  mid: { name: "Mid", detail: "Some weekends off" },
  senior: { name: "Senior", detail: "More weekends off, fewer early reports" },
};

const link = (params: Record<string, string>) => `/generate?${new URLSearchParams(params).toString()}`;
const perWeek = (n: number) => `${n.toLocaleString("en-US")} departures a week`;

export default async function GeneratePage({ searchParams }: PageProps<"/generate">) {
  const params = await searchParams;
  const options = await listPickerOptions(getDb());

  const forAirline = options.filter((o) => o.airlineIcao === params.airline);
  const forFamily = forAirline.filter((o) => o.familyId === params.family);
  const chosen = forFamily.find((o) => o.baseCode === params.base);
  const seniority = SENIORITIES.find((s) => s === params.seniority);

  return (
    <>
      <header className="flex flex-col gap-space-2">
        <p className="text-data-sm text-ink-muted uppercase">28 days</p>
        <h1 className="text-display">New roster</h1>
      </header>

      {options.length === 0 ? (
        <div className="flex flex-col gap-space-2">
          <p className="text-title">No airlines yet</p>
          <p className="text-body text-ink-muted">Airlines appear here once their schedule is published.</p>
        </div>
      ) : (
        <Step title="Airline">
          {distinct(options, "airlineIcao").map((o) => (
            <li key={o.airlineIcao}>
              <OptionTile
                href={link({ airline: o.airlineIcao })}
                code={o.airlineIata}
                name={o.airlineName}
                selected={o.airlineIcao === params.airline}
              />
            </li>
          ))}
        </Step>
      )}

      {forAirline.length > 0 && (
        <Step title="Aircraft family">
          {distinct(forAirline, "familyId").map((o) => (
            <li key={o.familyId}>
              <OptionTile
                href={link({ airline: o.airlineIcao, family: o.familyId })}
                code={o.familyId.toUpperCase()}
                name={o.familyName}
                selected={o.familyId === params.family}
              />
            </li>
          ))}
        </Step>
      )}

      {forFamily.length > 0 && (
        <Step title="Base">
          {forFamily.map((o) => (
            <li key={o.baseCode}>
              <OptionTile
                href={link({ airline: o.airlineIcao, family: o.familyId, base: o.baseCode })}
                code={o.baseCode}
                name={o.baseName}
                detail={perWeek(o.weeklyDepartures)}
                selected={o === chosen}
              />
            </li>
          ))}
        </Step>
      )}

      {chosen && (
        <Step title="Seniority">
          {SENIORITIES.map((s) => (
            <li key={s}>
              <OptionTile
                href={link({
                  airline: chosen.airlineIcao,
                  family: chosen.familyId,
                  base: chosen.baseCode,
                  seniority: s,
                })}
                name={seniorityTiles[s].name}
                detail={seniorityTiles[s].detail}
                selected={s === seniority}
              />
            </li>
          ))}
        </Step>
      )}

      {chosen && seniority && (
        <div className="flex flex-wrap items-center gap-space-6">
          <GenerateForm
            airline={chosen.airlineIcao}
            family={chosen.familyId}
            base={chosen.baseCode}
            seniority={seniority}
            label="Generate roster"
          />
          <p role="status" className="text-data">
            {chosen.airlineIata} {chosen.familyId.toUpperCase()} {chosen.baseCode} {seniority}
          </p>
        </div>
      )}
    </>
  );
}
