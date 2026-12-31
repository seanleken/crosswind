import { listDatasets } from "@crosswind/db";
import type { Metadata } from "next";
import { requireSession } from "@/server/auth";
import { getDb } from "@/server/db";

export const metadata: Metadata = { title: "Data" };

const sourceNames: Record<string, string> = { aerodatabox: "AeroDataBox" };

export default async function DataPage() {
  await requireSession();
  const datasets = await listDatasets(getDb());

  return (
    <>
      <header className="flex flex-col gap-space-2">
        <p className="text-data-sm text-ink-muted uppercase">Where the flights come from</p>
        <h1 className="text-display">Data</h1>
      </header>
      {datasets.length === 0 ? (
        <p className="text-body text-ink-muted">No schedules have been imported yet.</p>
      ) : (
        <ul className="flex flex-col gap-space-4">
          {datasets.map((d) => (
            <li
              key={`${d.airline} ${d.source} ${d.weekStart}`}
              className="flex flex-col gap-space-6 rounded-lg bg-surface p-7"
            >
              <h2 className="text-title">{d.airline}</h2>
              <dl className="flex flex-wrap gap-space-8">
                {[
                  ["Source", sourceNames[d.source] ?? d.source],
                  ["Week", `${d.weekStart} to ${d.weekEnd}`],
                  ["Weekly legs", d.legs.toLocaleString("en-US")],
                  ["Imported", d.importedOn],
                ].map(([label, value]) => (
                  <div key={label} className="flex flex-col gap-space-2">
                    <dt className="text-label">{label}</dt>
                    <dd className="text-data">{value}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-data-sm text-ink-muted">{d.licence}</p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
