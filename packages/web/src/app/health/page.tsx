import { readHealth } from "@crosswind/db";
import { formatZulu } from "@crosswind/domain";
import type { Metadata } from "next";
import { connection } from "next/server";
import { getDb } from "@/server/db";

export const metadata: Metadata = { title: "System health" };

export default async function HealthPage() {
  await connection();
  const health = await readHealth(getDb());

  return (
    <main className="flex flex-col gap-space-8 px-space-6 py-10 md:px-space-12">
      <header className="flex flex-col gap-space-2">
        <p className="text-data-sm text-ink-muted uppercase">Crosswind</p>
        <h1 className="text-display">System health</h1>
      </header>
      <dl className="flex flex-wrap gap-space-12 rounded-lg bg-surface p-7">
        <div className="flex flex-col gap-space-2">
          <dt className="text-label">Database</dt>
          <dd className="text-data-lg uppercase">{health.value}</dd>
        </div>
        <div className="flex flex-col gap-space-2">
          <dt className="text-label">Checked</dt>
          <dd className="text-data-lg">{formatZulu(health.checkedAt)}</dd>
        </div>
      </dl>
    </main>
  );
}
