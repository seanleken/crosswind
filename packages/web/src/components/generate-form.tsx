interface GenerateFormProps {
  airline: string;
  family: string;
  base: string;
  label: string;
}

/** Opens /trip without a seed, which picks a new one. A plain form, so it works before scripts load. */
export function GenerateForm({ airline, family, base, label }: GenerateFormProps) {
  return (
    <form action="/trip">
      <input type="hidden" name="airline" value={airline} />
      <input type="hidden" name="family" value={family} />
      <input type="hidden" name="base" value={base} />
      <button
        type="submit"
        className="text-body-strong min-h-12 cursor-pointer rounded-md bg-accent px-space-6 text-on-accent"
      >
        {label}
      </button>
    </form>
  );
}
