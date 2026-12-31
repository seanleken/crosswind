import { listAirlineChoices, loadGeneratorData, type Database } from "@crosswind/db";
import { checkRoster, generateRoster, SENIORITIES } from "@crosswind/domain";

export interface AirlineCheck {
  rosters: number;
  problems: string[];
}

/** Generates rosters across every base, family and seniority of an airline, and runs the rule checker on each. */
export async function checkAirline(db: Database, airlineIcao: string, atLeast = 500): Promise<AirlineCheck> {
  const choices = await listAirlineChoices(db, airlineIcao);
  if (choices.length === 0) return { rosters: 0, problems: ["It has no bases."] };
  const seeds = Math.ceil(atLeast / (choices.length * SENIORITIES.length));
  const problems: string[] = [];
  let rosters = 0;

  for (const choice of choices) {
    const data = await loadGeneratorData(db, { airlineIcao, ...choice }, { includeDrafts: true });
    const name = `${choice.familyId} ${choice.baseCode}`;
    if (!data) {
      problems.push(`${name}: no departures in the imported schedule`);
      continue;
    }
    for (const seniority of SENIORITIES) {
      for (let seed = 0; seed < seeds; seed++) {
        const roster = generateRoster({ ...data, seed, seniority });
        const label = `${name} ${seniority} seed ${String(seed)}`;
        if (!roster) {
          problems.push(`${label}: no legal roster found`);
          continue;
        }
        rosters += 1;
        const result = checkRoster(roster, { ...data, familyId: choice.familyId });
        if (!result.legal) problems.push(...result.violations.map((v) => `${label}: ${v.rule}, ${v.detail}`));
      }
    }
  }
  return { rosters, problems };
}
