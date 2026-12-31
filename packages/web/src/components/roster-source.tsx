import type { GeneratorData } from "@crosswind/db";

const rosterTypes: Record<string, string> = { "seniority-trip-lines": "Seniority trip lines" };

/** Which roster type and rules made the roster, and how well sourced the airline's profile is. */
export function RosterSource({ data }: { data: GeneratorData }) {
  const { evidenced, estimated, assumed } = data.confidence;
  return (
    <p className="text-data-sm text-ink-muted uppercase">
      {rosterTypes[data.rosterType] ?? data.rosterType} · {data.ruleSetName} · Profile: {evidenced} evidenced,{" "}
      {estimated} estimated, {assumed} assumed
    </p>
  );
}
