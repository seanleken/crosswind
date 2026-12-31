import Link from "next/link";
import type { ReactNode } from "react";
import { KeepSignedIn } from "@/components/account/keep-signed-in";
import { SignOutButton } from "@/components/account/sign-out-button";
import { Nav } from "@/components/nav";
import { getSession } from "@/server/auth";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const session = await getSession();
  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <aside className="flex flex-col gap-space-4 border-line p-space-4 max-md:border-b md:w-[220px] md:shrink-0 md:gap-space-8 md:border-r md:p-space-8 md:px-space-4">
        <Link href="/" className="flex min-h-11 items-center px-space-3 text-[18px] font-bold">
          Crosswind
        </Link>
        <Nav signedIn={session !== null} />
        <div className="flex flex-wrap items-center md:mt-auto md:flex-col md:items-start">
          {session ? (
            <>
              <KeepSignedIn />
              <span className="text-data-sm max-w-full truncate px-space-3 text-ink-muted">{session.user.name}</span>
              <SignOutButton />
            </>
          ) : (
            <Link href="/sign-in" className="text-body flex min-h-11 items-center px-space-3 text-ink-muted hover:text-ink">
              Sign in
            </Link>
          )}
        </div>
      </aside>
      <main className="flex min-w-0 flex-1 flex-col gap-space-8 px-space-4 py-10 md:px-space-12">
        {children}
      </main>
    </div>
  );
}
