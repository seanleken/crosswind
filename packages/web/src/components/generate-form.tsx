import type { Seniority } from "@crosswind/domain";

interface GenerateFormProps {
  airline: string;
  family: string;
  base: string;
  seniority: Seniority;
  label: string;
}

/** Opens /roster without a seed, which picks a new one. A plain form, so it works before scripts load. */
export function GenerateForm({ airline, family, base, seniority, label }: GenerateFormProps) {
  return (
    <form action="/roster">
      <input type="hidden" name="airline" value={airline} />
      <input type="hidden" name="family" value={family} />
      <input type="hidden" name="base" value={base} />
      <input type="hidden" name="seniority" value={seniority} />
      <button
        type="submit"
        className="text-body-strong min-h-12 cursor-pointer rounded-md bg-accent px-space-6 text-on-accent"
      >
        {label}
      </button>
    </form>
  );
}
