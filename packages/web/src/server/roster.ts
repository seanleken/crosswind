import { randomInt } from "node:crypto";
import { loadGeneratorData, type GeneratorData } from "@crosswind/db";
import {
  generateRoster,
  SENIORITIES,
  summariseRoster,
  type Roster,
  type RosterSummary,
  type Seniority,
} from "@crosswind/domain";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireSession } from "@/server/auth";
import { getDb } from "@/server/db";

const choice = z.string().regex(/^[A-Za-z0-9-]{1,20}$/);
const requestSchema = z.object({
  airline: choice,
  family: choice,
  base: choice,
  seniority: z.enum(SENIORITIES),
  seed: z.coerce.number().int().min(0).max(0xffffffff).optional(),
});

export interface RosterChoice {
  airline: string;
  family: string;
  base: string;
  seniority: Seniority;
}

export interface GeneratedRoster {
  choice: RosterChoice;
  /** The address query that reproduces this roster. */
  query: string;
  data: GeneratorData;
  /** Undefined when no legal roster was found. */
  result: { roster: Roster; summary: RosterSummary } | undefined;
}

/** Builds the roster an address asks for. Unknown choices go back to the picker, and no seed picks a new one. */
export async function rosterFromParams(
  searchParams: Promise<Record<string, string | string[] | undefined>>,
): Promise<GeneratedRoster> {
  await requireSession();
  const params = requestSchema.safeParse(await searchParams);
  if (!params.success) redirect("/generate");
  const { seed, ...choice } = params.data;
  if (seed === undefined) {
    redirect(`/roster?${new URLSearchParams({ ...choice, seed: String(randomInt(2 ** 32)) }).toString()}`);
  }
  const data = await loadGeneratorData(getDb(), {
    airlineIcao: choice.airline,
    familyId: choice.family,
    baseCode: choice.base,
  });
  if (!data) redirect("/generate");

  const roster = generateRoster({ ...data, seed, seniority: choice.seniority });
  return {
    choice,
    query: new URLSearchParams({ ...choice, seed: String(seed) }).toString(),
    data,
    result: roster && { roster, summary: summariseRoster(roster, data.base, data.targets) },
  };
}
