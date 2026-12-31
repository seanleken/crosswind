import {
  isLive,
  listAirlineChoices,
  loadGeneratorData,
  mislabelledAirports,
  publishProblems,
  type Database,
} from "@crosswind/db";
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
  const problems = await mislabelledAirports(db, airlineIcao);
  let rosters = 0;

  for (const choice of choices) {
    const data = await loadGeneratorData(db, { airlineIcao, ...choice }, { includeDrafts: true });
    const name = `${choice.familyId} ${choice.baseCode}`;
    if (!data) {
      problems.push(`${name}: no departures in the imported schedule`);
      continue;
    }
    const { base, legs } = data;
    const unused = base.airports.filter((icao) => !legs.some((l) => l.origin.icao === icao));
    problems.push(...unused.map((icao) => `${name}: no departures from ${icao}`));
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

export function checkFailure(airlineIcao: string, problems: string[]): string {
  const shown = problems.slice(0, 20).map((p) => `- ${p}`);
  if (problems.length > shown.length) shown.push(`- and ${String(problems.length - shown.length)} more`);
  return `${airlineIcao} failed its roster check.\n${shown.join("\n")}`;
}

/**
 * Makes a change to an airline's schedule or profile. A live airline has to pass the roster check with the
 * change made, or everything is put back. Nobody sees the change before then.
 */
export async function changeAirline(
  db: Database,
  airlineIcao: string,
  change: (db: Database) => Promise<void>,
  atLeast?: number,
): Promise<void> {
  await db.transaction(async (tx) => {
    await change(tx);
    if (!(await isLive(tx, airlineIcao))) return;
    const missing = await publishProblems(tx, airlineIcao);
    const problems = missing.length > 0 ? missing : (await checkAirline(tx, airlineIcao, atLeast)).problems;
    if (problems.length > 0) {
      throw new Error(
        `${checkFailure(airlineIcao, problems)}\nIt is live, so nothing was changed. Unpublish it first to change it anyway.`,
      );
    }
  });
}
