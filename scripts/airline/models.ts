import type { SeedFamily, SeedModels } from "./seed-files.ts";

export type ModelMatch =
  | { kind: "type"; type: string; familyId: string }
  | { kind: "family"; familyId: string }
  | { kind: "skip" };

const normalise = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Builds the lookup from a source's model name. Undefined means the name is not in the seed file. */
export function modelMatcher(models: SeedModels, families: SeedFamily[]) {
  const familyOfType = new Map(families.flatMap((f) => f.types.map((t) => [t, f.id] as const)));
  const familyIds = new Set(families.map((f) => f.id));
  const matches = new Map<string, ModelMatch>();
  const add = (name: string, match: ModelMatch) => {
    const key = normalise(name);
    if (matches.has(key)) throw new Error(`"${name}" is listed twice in seed/aircraft-models.json.`);
    matches.set(key, match);
  };
  for (const [name, type] of Object.entries(models.types)) {
    const familyId = familyOfType.get(type);
    if (!familyId) throw new Error(`"${name}" maps to ${type}, which is in no aircraft family.`);
    add(name, { kind: "type", type, familyId });
  }
  for (const [name, familyId] of Object.entries(models.families)) {
    if (!familyIds.has(familyId)) throw new Error(`"${name}" maps to unknown family ${familyId}.`);
    add(name, { kind: "family", familyId });
  }
  for (const name of models.skip.models) add(name, { kind: "skip" });
  return (name: string) => matches.get(normalise(name));
}
