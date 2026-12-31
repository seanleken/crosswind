"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/generate", label: "New roster" },
  { href: "/data", label: "Data" },
  { href: "/settings", label: "Settings", account: true },
];

export function Nav({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main">
      <ul className="flex flex-wrap gap-space-1 md:flex-col">
        {items.filter((item) => signedIn || !item.account).map(({ href, label }) => {
          const active = pathname === href;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`text-body flex min-h-11 items-center rounded-md p-space-3 ${
                  active ? "bg-surface-raised" : "text-ink-muted"
                }`}
              >
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
