import Link from "next/link";
import type { ReactNode } from "react";

export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col gap-space-8 p-space-4 sm:p-space-12">
      <Link href="/" className="flex min-h-11 items-center self-start text-[18px] font-bold">
        Crosswind
      </Link>
      <main className="mx-auto w-full max-w-[420px]">{children}</main>
    </div>
  );
}
