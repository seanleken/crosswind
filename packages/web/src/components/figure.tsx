interface FigureProps {
  label: string;
  value: string;
  detail?: string;
}

/** A labelled figure, for use inside a `dl`. */
export function Figure({ label, value, detail }: FigureProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <dt className="text-label">{label}</dt>
      <dd className="flex flex-col">
        <span className="text-data-lg">{value}</span>
        {detail && <span className="text-data-sm text-ink-muted uppercase">{detail}</span>}
      </dd>
    </div>
  );
}
