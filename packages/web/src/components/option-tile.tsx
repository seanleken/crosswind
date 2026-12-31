import Link from "next/link";

interface OptionTileProps {
  href: string;
  /** Left out when the choice has no code. */
  code?: string;
  name: string;
  detail?: string;
  selected: boolean;
}

/** One choice in the picker. A link, so each step has its own address and the back button works. */
export function OptionTile({ href, code, name, detail, selected }: OptionTileProps) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={selected ? "true" : undefined}
      className={`flex min-h-[124px] flex-col gap-space-2 rounded-md border bg-surface p-space-4 hover:bg-surface-raised ${
        selected ? "border-accent" : "border-line"
      }`}
    >
      {code && <span className="text-data-code">{code}</span>}
      <span className={code ? "text-body" : "text-title"}>{name}</span>
      {detail && <span className="text-data-sm text-ink-muted">{detail}</span>}
    </Link>
  );
}
