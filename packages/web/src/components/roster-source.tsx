import type { GeneratorData } from "@crosswind/db";

const rosterTypes: Record<string, string> = { "seniority-trip-lines": "Seniority trip lines" };

/** Which roster type and rules made the roster, and how well sourced the airline's profile is. */
export function RosterSource({ data }: { data: GeneratorData }) {
  const { evidenced, estimated, assumed } = data.confidence;
  return (
    <p className="text-data-sm text-ink-muted">
      {rosterTypes[data.rosterType] ?? data.rosterType}. {data.ruleSetName} duty limits. Profile values: {evidenced}{" "}
      evidenced, {estimated} estimated, {assumed} assumed.
    </p>
  );
}
