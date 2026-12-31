interface TotalsStripProps {
  /** Five at most. */
  totals: [label: string, value: string][];
}

export function TotalsStrip({ totals }: TotalsStripProps) {
  return (
    <dl aria-label="Totals" className="grid grid-cols-2 gap-space-3 lg:grid-cols-5">
      {totals.map(([label, value]) => (
        <div key={label} className="flex flex-col gap-space-2 rounded-md border border-line p-space-4">
          <dt className="text-label">{label}</dt>
          <dd className="text-data-lg">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
