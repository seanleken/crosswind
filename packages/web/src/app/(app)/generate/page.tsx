import { SENIORITIES, type Seniority } from "@crosswind/domain";
import { listPickerOptions, type PickerOption } from "@crosswind/db";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { PickerSteps } from "@/components/picker-steps";
import { RadioTile, type TileOption } from "@/components/radio-tile";
import { requireSession } from "@/server/auth";
import { getDb } from "@/server/db";

export const metadata: Metadata = { title: "New roster" };

const STEPS = ["airline", "family", "base", "seniority"] as const;
type Step = (typeof STEPS)[number];
type Choices = Partial<Record<Step, string>>;

const seniorityTiles: Record<Seniority, { name: string; detail: string }> = {
  junior: { name: "Junior", detail: "Fewer weekends off, more early reports" },
  mid: { name: "Mid", detail: "Some weekends off" },
  senior: { name: "Senior", detail: "More weekends off, fewer early reports" },
};

/** The first option for each distinct value of `key`. */
function distinct(options: PickerOption[], key: keyof PickerOption): PickerOption[] {
  return [...new Map(options.map((o) => [o[key], o])).values()];
}

/** What each step offers, given the choices before it. */
function tilesFor(step: Step, all: PickerOption[], chosen: Choices): TileOption[] {
  const forAirline = all.filter((o) => o.airlineIcao === chosen.airline);
  switch (step) {
    case "airline":
      return distinct(all, "airlineIcao").map((o) => ({ value: o.airlineIcao, code: o.airlineIata, name: o.airlineName }));
    case "family":
      return distinct(forAirline, "familyId").map((o) => ({
        value: o.familyId,
        code: o.familyId.toUpperCase(),
        name: o.familyName,
      }));
    case "base":
      return forAirline
        .filter((o) => o.familyId === chosen.family)
        .map((o) => ({
          value: o.baseCode,
          code: o.baseCode,
          name: o.baseName,
          detail: `${o.weeklyDepartures.toLocaleString("en-US")} departures a week`,
        }));
    case "seniority":
      return SENIORITIES.map((s) => ({ value: s, ...seniorityTiles[s] }));
  }
}

const address = (choices: Choices, step: Step) => `/generate?${new URLSearchParams({ ...choices, step }).toString()}`;

export default async function GeneratePage({ searchParams }: PageProps<"/generate">) {
  await requireSession();
  const params = await searchParams;
  const options = await listPickerOptions(getDb());

  if (options.length === 0) {
    return (
      <>
        <h1 className="text-display">New roster</h1>
        <div className="flex flex-col gap-space-2">
          <p className="text-title">No airlines yet</p>
          <p className="text-body text-ink-muted">Airlines appear here once their schedule is published.</p>
        </div>
      </>
    );
  }

  // Keep the choices that exist. One that no longer fits an earlier choice is asked again.
  const chosen: Choices = {};
  const steps = STEPS.map((id) => {
    const tiles = tilesFor(id, options, chosen);
    const picked = tiles.find((t) => t.value === params[id]);
    if (picked) chosen[id] = picked.value;
    return { id, tiles, picked };
  });
  const unanswered = steps.findIndex((s) => !s.picked);
  const furthest = unanswered === -1 ? steps.length - 1 : unanswered;
  const requested = steps.findIndex((s) => s.id === params.step);
  const index = requested === -1 ? furthest : Math.min(requested, furthest);
  const step = steps[index];
  if (!step) return null;

  const airline = options.find((o) => o.airlineIcao === chosen.airline);
  const family = options.find((o) => o.familyId === chosen.family);
  const copy: Record<Step, { title: string; question: string; hint: string }> = {
    airline: { title: "Airline", question: "Which airline?", hint: "Airlines with a published schedule." },
    family: {
      title: "Aircraft",
      question: "Which aircraft family?",
      hint: `Families ${airline?.airlineName ?? ""} flies.`,
    },
    base: {
      title: "Base",
      question: "Which base?",
      hint: `${airline?.airlineName ?? ""} bases with ${family?.familyName ?? ""} flying, busiest first.`,
    },
    seniority: {
      title: "Seniority",
      question: "How senior?",
      hint: "Seniority decides who gets the better trips and days off.",
    },
  };

  const next = steps[index + 1]?.id;
  const previous = steps[index - 1]?.id;
  const selected = step.picked?.value ?? (step.tiles.length === 1 ? step.tiles[0]?.value : undefined);
  const fields = (
    <>
      {STEPS.filter((id) => id !== step.id && chosen[id] !== undefined).map((id) => (
        <input key={id} type="hidden" name={id} value={chosen[id]} />
      ))}
      {next && <input type="hidden" name="step" value={next} />}
      <fieldset key={step.id} className="flex flex-col">
        <legend className="mb-space-4 flex flex-col gap-space-1">
          <h2 className="text-title">{copy[step.id].question}</h2>
          <span className="text-body text-ink-muted">{copy[step.id].hint}</span>
        </legend>
        <div className="grid grid-cols-2 gap-space-3 lg:grid-cols-3 xl:grid-cols-4">
          {step.tiles.map((tile) => (
            <RadioTile key={tile.value} group={step.id} option={tile} selected={tile.value === selected} />
          ))}
        </div>
      </fieldset>
      <div className="flex flex-wrap justify-between gap-space-4">
        {previous && (
          <Link
            href={address(chosen, previous)}
            className="text-body-strong inline-flex min-h-12 items-center rounded-md border border-line px-space-6"
          >
            Back
          </Link>
        )}
        <button
          type="submit"
          className="text-body-strong ml-auto min-h-12 cursor-pointer rounded-md bg-accent px-space-6 text-on-accent"
        >
          {next ? "Continue" : "Generate roster"}
        </button>
      </div>
    </>
  );
  const layout = "flex flex-col gap-space-8";

  return (
    <>
      <header className="flex flex-col gap-space-2">
        <p className="text-data-sm text-ink-muted uppercase">
          28 days · Step {index + 1} of {steps.length}
        </p>
        <h1 className="text-display">New roster</h1>
      </header>

      <PickerSteps
        steps={steps.map(({ id, picked }, i) => ({
          title: copy[id].title,
          answer: picked && (picked.code ?? picked.name),
          href: picked && address(chosen, id),
          current: i === index,
        }))}
      />

      {next ? (
        <Form action="/generate" className={layout}>
          {fields}
        </Form>
      ) : (
        // A plain form: next/form would load the roster page early. Without a seed, it picks a new one.
        <form action="/roster" className={layout}>
          {fields}
        </form>
      )}
    </>
  );
}
