export interface TileOption {
  value: string;
  /** Left out when the choice has no code. */
  code?: string;
  name: string;
  detail?: string;
}

interface RadioTileProps {
  /** The form field the choice fills in. */
  group: string;
  option: TileOption;
  selected: boolean;
}

/** One choice in a picker step: a radio button drawn as a tile. */
export function RadioTile({ group, option, selected }: RadioTileProps) {
  const { value, code, name, detail } = option;
  return (
    <label className="relative flex min-h-32 cursor-pointer flex-col gap-space-2 rounded-md border border-transparent bg-surface px-5 py-space-4 outline-offset-2 outline-ink hover:bg-surface-raised has-checked:border-accent has-checked:bg-surface-raised has-focus-visible:outline-2">
      <input type="radio" name={group} value={value} defaultChecked={selected} required className="sr-only" />
      {code && <span className="text-data-code">{code}</span>}
      <span className={code ? "text-body" : "text-title"}>{name}</span>
      {detail && <span className="text-data-sm text-ink-muted">{detail}</span>}
    </label>
  );
}
